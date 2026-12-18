import struct, sys, os, json

path = sys.argv[1]
data = open(path, 'rb').read()
assert data[:4] == b'MDMP', 'not a minidump'
version, stream_count, dir_rva, checksum, timestamp, flags = struct.unpack_from('<IIIIIQ', data, 4)
print('minidump', {'version': hex(version), 'streams': stream_count, 'dir_rva': dir_rva, 'timestamp': timestamp, 'flags': hex(flags)})

streams = {}
for i in range(stream_count):
    typ, size, rva = struct.unpack_from('<III', data, dir_rva + i * 12)
    streams.setdefault(typ, []).append((size, rva))
print('stream types', sorted(streams))

def cstr_at(rva):
    n = struct.unpack_from('<I', data, rva)[0]
    return data[rva + 4:rva + 4 + n].decode('utf-16-le', errors='replace')

# System info
if 7 in streams:
    _, rva = streams[7][0]
    arch, level, rev, ncpu, prod, major, minor, build, platform, csd_rva, suite, reserved = struct.unpack_from('<HHHBBIIIIIIH', data, rva)
    print('system', {'arch': arch, 'ncpu': ncpu, 'major': major, 'minor': minor, 'build': build, 'platform': platform})
else:
    arch = None

# Module list
modules = []
if 4 in streams:
    _, rva = streams[4][0]
    count = struct.unpack_from('<I', data, rva)[0]
    off = rva + 4
    for i in range(count):
        base, size, checksum, timestamp, name_rva = struct.unpack_from('<QIIII', data, off)
        name = cstr_at(name_rva) if name_rva else ''
        modules.append({'base': base, 'size': size, 'name': name, 'timestamp': timestamp})
        off += 108
    print('modules', len(modules))

# Exception stream
exc = None
threads = []
if 6 in streams:
    _, rva = streams[6][0]
    tid, align = struct.unpack_from('<II', data, rva)
    code, eflags, rec, addr, nparams = struct.unpack_from('<IIQQI', data, rva + 8)
    params = struct.unpack_from('<15Q', data, rva + 8 + 32)
    ctx_size, ctx_rva = struct.unpack_from('<II', data, rva + 8 + 152)
    exc = {'thread_id': tid, 'code': code, 'flags': eflags, 'address': addr, 'nparams': nparams,
           'params': params[:nparams], 'context_size': ctx_size, 'context_rva': ctx_rva}
    print('exception', {k: (hex(v) if isinstance(v, int) else v) for k, v in exc.items() if k != 'params'})
    print('exception params', [hex(x) for x in params[:nparams]])

# Thread list
if 3 in streams:
    _, rva = streams[3][0]
    count = struct.unpack_from('<I', data, rva)[0]
    off = rva + 4
    for i in range(count):
        tid, suspend, pclass, priority, teb, stack_start, stack_size, stack_rva, ctx_size, ctx_rva = struct.unpack_from('<IIIIQQIIII', data, off)
        threads.append({'thread_id': tid, 'teb': teb, 'stack_start': stack_start, 'stack_size': stack_size,
                        'stack_rva': stack_rva, 'ctx_size': ctx_size, 'ctx_rva': ctx_rva})
        off += 48
    print('threads', len(threads))

# x86 context
regs = {}
if exc and exc['context_size'] >= 716:
    c = exc['context_rva']
    regs = {
        'edi': struct.unpack_from('<I', data, c + 0x9c)[0],
        'esi': struct.unpack_from('<I', data, c + 0xa0)[0],
        'ebx': struct.unpack_from('<I', data, c + 0xa4)[0],
        'edx': struct.unpack_from('<I', data, c + 0xa8)[0],
        'ecx': struct.unpack_from('<I', data, c + 0xac)[0],
        'eax': struct.unpack_from('<I', data, c + 0xb0)[0],
        'ebp': struct.unpack_from('<I', data, c + 0xb4)[0],
        'eip': struct.unpack_from('<I', data, c + 0xb8)[0],
        'eflags': struct.unpack_from('<I', data, c + 0xc0)[0],
        'esp': struct.unpack_from('<I', data, c + 0xc4)[0],
    }
    print('registers', {k: hex(v) for k, v in regs.items()})

def module_for(addr):
    for m in modules:
        if m['base'] <= addr < m['base'] + m['size']:
            return m
    return None

if exc:
    m = module_for(exc['address'])
    if m:
        print('fault module', m['name'], 'base', hex(m['base']), 'size', hex(m['size']), 'offset', hex(exc['address'] - m['base']))
    else:
        print('fault module', None, 'address', hex(exc['address']))

# stack memory for faulting thread
stack = None
if exc:
    t = next((x for x in threads if x['thread_id'] == exc['thread_id']), None)
    if t:
        print('fault thread', {k: (hex(v) if isinstance(v, int) else v) for k, v in t.items() if k not in ('stack_rva', 'ctx_rva')})
        stack = data[t['stack_rva']:t['stack_rva'] + t['stack_size']]
        print('stack bytes', len(stack))
        if regs:
            print('esp in stack', t['stack_start'] <= regs['esp'] < t['stack_start'] + t['stack_size'])
            print('ebp in stack', t['stack_start'] <= regs['ebp'] < t['stack_start'] + t['stack_size'])

# EBP chain
if stack and regs:
    start = t['stack_start']
    ebp = regs['ebp']
    chain = []
    seen = set()
    for _ in range(64):
        if ebp == 0 or ebp in seen or not (start <= ebp < start + len(stack) - 8):
            break
        seen.add(ebp)
        off = ebp - start
        prev, ret = struct.unpack_from('<II', stack, off)
        chain.append({'ebp': hex(ebp), 'return': hex(ret), 'module': (module_for(ret)['name'] if module_for(ret) else None),
                      'offset': (hex(ret - module_for(ret)['base']) if module_for(ret) else None)})
        if prev == 0 or prev <= ebp:
            break
        ebp = prev
    print('ebp_chain', chain)

# stack return-address candidates
if stack and regs:
    start = t['stack_start']
    candidates = []
    for off in range(0, len(stack) - 3, 4):
        v = struct.unpack_from('<I', stack, off)[0]
        m = module_for(v)
        if m:
            candidates.append({'stack_addr': hex(start + off), 'return': hex(v), 'module': m['name'], 'offset': hex(v - m['base'])})
    print('stack_return_candidates', len(candidates))
    for x in candidates[:80]:
        print(' ', x)

# Save JSON
out = {'path': path, 'size': len(data), 'streams': {str(k): v for k, v in streams.items()},
       'modules': modules, 'exception': exc, 'registers': regs, 'threads': threads,
       'ebp_chain': chain if stack and regs else None, 'stack_return_candidates': candidates if stack and regs else None}
with open(os.path.join(os.path.dirname(path), 'minidump_analysis.json'), 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
