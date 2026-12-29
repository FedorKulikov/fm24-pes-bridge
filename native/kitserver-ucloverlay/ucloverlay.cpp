#define UNICODE
#define THISMOD &k_ucloverlay

#include <windows.h>
#include <d3d9.h>
#include <cstring>

#include "kload_exp.h"
#include "ucloverlay.h"

// Native overlay proof for PES 2013 v1.04 + Kitserver 13.4.
// No hard-coded game addresses, no executable patching, no AFS/EDIT writes.
// GDI renders into a DIB; the bitmap is uploaded into a managed D3D9 texture.
// We deliberately do not call Kitserver's KDrawText: it is a no-op in 13.4.

static KMOD k_ucloverlay = { MODID, NAMELONG, NAMESHORT, DEFAULT_DEBUG };
static const int PANEL_WIDTH = 760;
static const int PANEL_HEIGHT = 220;

static int g_overlayPage = -1;
static bool g_overlayActive = false;
static bool g_showPanel = false;
static HBITMAP g_panelBitmap = NULL;
static DWORD* g_panelPixels = NULL;
static IDirect3DTexture9* g_panelTexture = NULL;
static bool g_buildFailedLogged = false;

static void DrawGdiText(HDC dc, HFONT font, COLORREF color,
                        const wchar_t* text, int x, int y, int width, int height)
{
    HGDIOBJ oldFont = SelectObject(dc, font);
    SetTextColor(dc, color);
    SetBkMode(dc, TRANSPARENT);
    RECT rc = { x, y, x + width, y + height };
    DrawTextW(dc, text, -1, &rc, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
    SelectObject(dc, oldFont);
}

static bool BuildPanelBitmap()
{
    if (g_panelBitmap && g_panelPixels) return true;

    HDC dc = CreateCompatibleDC(NULL);
    if (!dc) return false;

    BITMAPINFO bmi;
    ZeroMemory(&bmi, sizeof(bmi));
    bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    bmi.bmiHeader.biWidth = PANEL_WIDTH;
    bmi.bmiHeader.biHeight = -PANEL_HEIGHT;
    bmi.bmiHeader.biPlanes = 1;
    bmi.bmiHeader.biBitCount = 32;
    bmi.bmiHeader.biCompression = BI_RGB;

    void* bits = NULL;
    HBITMAP bitmap = CreateDIBSection(dc, &bmi, DIB_RGB_COLORS, &bits, NULL, 0);
    if (!bitmap || !bits) {
        if (bitmap) DeleteObject(bitmap);
        DeleteDC(dc);
        return false;
    }

    HGDIOBJ oldBitmap = SelectObject(dc, bitmap);
    RECT whole = { 0, 0, PANEL_WIDTH, PANEL_HEIGHT };
    HBRUSH background = CreateSolidBrush(RGB(9, 18, 34));
    FillRect(dc, &whole, background);
    DeleteObject(background);

    RECT topBar = { 0, 0, PANEL_WIDTH, 7 };
    HBRUSH accent = CreateSolidBrush(RGB(39, 152, 238));
    FillRect(dc, &topBar, accent);
    DeleteObject(accent);

    HFONT titleFont = CreateFontW(29, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE,
        DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
        ANTIALIASED_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Arial");
    HFONT subFont = CreateFontW(18, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE,
        DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
        ANTIALIASED_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Arial");
    HFONT bodyFont = CreateFontW(17, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE,
        DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
        ANTIALIASED_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Arial");

    DrawGdiText(dc, titleFont, RGB(255, 255, 255),
        L"UEFA CHAMPIONS LEAGUE", 28, 22, 700, 40);
    DrawGdiText(dc, subFont, RGB(94, 190, 255),
        L"SEASON 2026/27  |  NATIVE PES 2013 MODULE", 30, 66, 700, 30);

    RECT separator = { 30, 108, PANEL_WIDTH - 30, 110 };
    HBRUSH separatorBrush = CreateSolidBrush(RGB(45, 70, 99));
    FillRect(dc, &separator, separatorBrush);
    DeleteObject(separatorBrush);

    DrawGdiText(dc, bodyFont, RGB(242, 246, 252),
        L"Kitserver overlay is active inside PES 2013.", 30, 121, 700, 28);
    DrawGdiText(dc, bodyFont, RGB(242, 246, 252),
        L"Next: connect the league-phase table and match flow.", 30, 153, 700, 28);
    DrawGdiText(dc, subFont, RGB(255, 210, 105),
        L"F9 - hide this panel", 30, 185, 700, 25);

    if (titleFont) DeleteObject(titleFont);
    if (subFont) DeleteObject(subFont);
    if (bodyFont) DeleteObject(bodyFont);

    SelectObject(dc, oldBitmap);
    DeleteDC(dc);

    g_panelBitmap = bitmap;
    g_panelPixels = static_cast<DWORD*>(bits);
    for (int i = 0; i < PANEL_WIDTH * PANEL_HEIGHT; ++i) {
        g_panelPixels[i] |= 0xff000000;
    }
    return true;
}

static bool EnsurePanelTexture(IDirect3DDevice9* device)
{
    if (g_panelTexture) return true;
    if (!device || !BuildPanelBitmap()) return false;

    HRESULT hr = device->CreateTexture(PANEL_WIDTH, PANEL_HEIGHT, 1, 0,
        D3DFMT_A8R8G8B8, D3DPOOL_MANAGED, &g_panelTexture, NULL);
    if (FAILED(hr) || !g_panelTexture) {
        g_panelTexture = NULL;
        return false;
    }

    D3DLOCKED_RECT locked;
    hr = g_panelTexture->LockRect(0, &locked, NULL, 0);
    if (FAILED(hr)) {
        g_panelTexture->Release();
        g_panelTexture = NULL;
        return false;
    }

    for (int y = 0; y < PANEL_HEIGHT; ++y) {
        BYTE* destination = static_cast<BYTE*>(locked.pBits) + y * locked.Pitch;
        const BYTE* source = reinterpret_cast<const BYTE*>(g_panelPixels) + y * PANEL_WIDTH * 4;
        memcpy(destination, source, PANEL_WIDTH * 4);
    }
    g_panelTexture->UnlockRect(0);
    return true;
}

static void OnOverlayEvent(bool overlayOn, bool isExhibitionMode, int delta, DWORD menuMode)
{
    (void)isExhibitionMode;
    (void)delta;
    (void)menuMode;
    g_overlayActive = overlayOn;

    if (!overlayOn) {
        g_showPanel = false;
        if (g_overlayPage >= 0) setOverlayPageVisible(g_overlayPage, false);
    }
}

static void OnKeyboardEvent(int code, WPARAM key, LPARAM keyState)
{
    if (code < 0 || (keyState & 0x80000000) == 0) return;

    if (key == VK_F9 && g_overlayActive && g_overlayPage >= 0) {
        g_showPanel = !g_showPanel;
        setOverlayPageVisible(g_overlayPage, g_showPanel);
        LOG(L"UCL panel %s.", g_showPanel ? L"shown" : L"hidden");
    }
}

struct UCLVERTEX {
    float x, y, z, rhw;
    DWORD color;
    float u, v;
};

static HRESULT STDMETHODCALLTYPE OnPresent(IDirect3DDevice9* device,
    CONST RECT* sourceRect, CONST RECT* destinationRect, HWND window, LPVOID unused)
{
    (void)sourceRect;
    (void)destinationRect;
    (void)window;
    (void)unused;

    if (!g_overlayActive || !g_showPanel || g_overlayPage < 0 ||
        getOverlayPage() != g_overlayPage) return D3D_OK;

    if (!EnsurePanelTexture(device)) {
        if (!g_buildFailedLogged) {
            LOG(L"Unable to create UCL panel texture.");
            g_buildFailedLogged = true;
        }
        return D3D_OK;
    }

    IDirect3DStateBlock9* state = NULL;
    if (FAILED(device->CreateStateBlock(D3DSBT_ALL, &state)) || !state) return D3D_OK;
    state->Capture();

    if (SUCCEEDED(device->BeginScene())) {
        PESINFO* game = getPesInfo();
        float sx = (game && game->bbWidth) ? game->bbWidth / 1024.0f : 1.0f;
        float sy = (game && game->bbHeight) ? game->bbHeight / 768.0f : 1.0f;
        float x = 28.0f * sx;
        float y = 48.0f * sy;
        float w = PANEL_WIDTH * sx;
        float h = PANEL_HEIGHT * sy;
        DWORD opacity = D3DCOLOR_ARGB(238, 255, 255, 255);

        UCLVERTEX vertices[4] = {
            { x,     y,     0.0f, 1.0f, opacity, 0.0f, 0.0f },
            { x + w, y,     0.0f, 1.0f, opacity, 1.0f, 0.0f },
            { x,     y + h, 0.0f, 1.0f, opacity, 0.0f, 1.0f },
            { x + w, y + h, 0.0f, 1.0f, opacity, 1.0f, 1.0f }
        };

        device->SetVertexShader(NULL);
        device->SetPixelShader(NULL);
        device->SetFVF(D3DFVF_XYZRHW | D3DFVF_DIFFUSE | D3DFVF_TEX1);
        device->SetTexture(0, g_panelTexture);
        device->SetTextureStageState(0, D3DTSS_COLOROP, D3DTOP_MODULATE);
        device->SetTextureStageState(0, D3DTSS_COLORARG1, D3DTA_TEXTURE);
        device->SetTextureStageState(0, D3DTSS_COLORARG2, D3DTA_DIFFUSE);
        device->SetTextureStageState(0, D3DTSS_ALPHAOP, D3DTOP_MODULATE);
        device->SetTextureStageState(0, D3DTSS_ALPHAARG1, D3DTA_TEXTURE);
        device->SetTextureStageState(0, D3DTSS_ALPHAARG2, D3DTA_DIFFUSE);
        device->SetSamplerState(0, D3DSAMP_MINFILTER, D3DTEXF_LINEAR);
        device->SetSamplerState(0, D3DSAMP_MAGFILTER, D3DTEXF_LINEAR);
        device->SetRenderState(D3DRS_ZENABLE, FALSE);
        device->SetRenderState(D3DRS_ALPHABLENDENABLE, TRUE);
        device->SetRenderState(D3DRS_SRCBLEND, D3DBLEND_SRCALPHA);
        device->SetRenderState(D3DRS_DESTBLEND, D3DBLEND_INVSRCALPHA);
        device->SetRenderState(D3DRS_CULLMODE, D3DCULL_NONE);
        device->DrawPrimitiveUP(D3DPT_TRIANGLESTRIP, 2, vertices, sizeof(UCLVERTEX));
        device->EndScene();
    }

    state->Apply();
    state->Release();
    return D3D_OK;
}

static HRESULT STDMETHODCALLTYPE OnReset(IDirect3DDevice9* device, LPVOID params)
{
    (void)device;
    (void)params;
    if (g_panelTexture) {
        g_panelTexture->Release();
        g_panelTexture = NULL;
    }
    return D3D_OK;
}

EXTERN_C BOOL WINAPI DllMain(HINSTANCE instance, DWORD reason, LPVOID reserved)
{
    (void)reserved;

    if (reason == DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(instance);
        HMODULE loader = GetModuleHandleW(L"kload");
        if (!loader) {
            OutputDebugStringW(L"[UCLOverlay] kload.dll not found; module inert.\n");
            return TRUE;
        }

        typedef DWORD (WINAPI *GET_LOADER_VERSION)();
        GET_LOADER_VERSION getLoaderVersion =
            reinterpret_cast<GET_LOADER_VERSION>(GetProcAddress(loader, "GetLoaderVersion"));
        if (!getLoaderVersion) {
            OutputDebugStringW(L"[UCLOverlay] GetLoaderVersion missing; module inert.\n");
            return TRUE;
        }

        DWORD loaderVersion = getLoaderVersion();
        if (HIWORD(loaderVersion) < 13 ||
            (HIWORD(loaderVersion) == 13 && LOWORD(loaderVersion) < 4)) {
            OutputDebugStringW(L"[UCLOverlay] Kitserver 13.4+ required; module inert.\n");
            return TRUE;
        }

        PESINFO* game = getPesInfo();
        if (!game || game->gameVersion != gvPES2013v104) {
            OutputDebugStringW(L"[UCLOverlay] PES 2013 v1.04 required; module inert.\n");
            return TRUE;
        }

        RegisterKModule(&k_ucloverlay);
        g_overlayPage = addOverlayCallback(OnOverlayEvent, true);
        if (g_overlayPage < 0) {
            LOG(L"Unable to register UCL overlay page.");
            return TRUE;
        }

        setOverlayPageVisible(g_overlayPage, false);
        addKeyboardCallback(OnKeyboardEvent);
        hookFunction(hk_D3D_Present, reinterpret_cast<void*>(OnPresent));
        hookFunction(hk_D3D_Reset, reinterpret_cast<void*>(OnReset));

        LOG(L"UCL native overlay probe loaded for PES 2013 v1.04. Press F9 in the Cup/Exhibition overlay.");
    }
    else if (reason == DLL_PROCESS_DETACH) {
        g_showPanel = false;
        g_overlayActive = false;
        if (g_panelTexture) {
            g_panelTexture->Release();
            g_panelTexture = NULL;
        }
        if (g_panelBitmap) {
            DeleteObject(g_panelBitmap);
            g_panelBitmap = NULL;
            g_panelPixels = NULL;
        }
    }
    return TRUE;
}
