project(ucloverlay)

add_library(${PROJECT_NAME} SHARED
    "ucloverlay.cpp"
    "ucloverlay.h"
)

target_link_libraries(${PROJECT_NAME} PRIVATE gdi32)
register_module(${PROJECT_NAME})
