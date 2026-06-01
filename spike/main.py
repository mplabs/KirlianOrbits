"""Phase 0 spike: prove the pygbag <-> Vite <-> Web Audio seam.

This is NOT the real port. It is the smallest pygame app that exercises every
edge of the integration the full port depends on:

  * pygame (SDL2) renders an animated scene into the browser <canvas>
  * Python -> JS   : calls window.KirlianAudio.noteOn(...) to make sound
  * JS -> Python   : polls values the JS shell publishes on window.KirlianAudio

If this runs in a browser and you hear beeps while the counters round-trip,
the architecture for the full port is sound.
"""

import asyncio
import math
import sys
import time

import pygame

IS_WEB = sys.platform == "emscripten"

if IS_WEB:
    import platform  # pygbag's JS bridge: platform.window is the JS `window`

WIDTH, HEIGHT = 1280, 720

# A little C-major pentatonic to cycle through so the beeps sound musical.
SCALE = [60, 62, 64, 67, 69, 72]

# Kirlian palette (matches the desktop app)
COLOR_BG = (10, 11, 16)
COLOR_PRIMARY = (189, 147, 249)
COLOR_PINK = (255, 121, 198)
COLOR_EMERALD = (80, 250, 123)
COLOR_TEXT = (248, 248, 242)
COLOR_MUTED = (139, 148, 158)
COLOR_AMBER = (255, 184, 108)
COLOR_TRACK = (45, 48, 65)


def bridge_note_on(note, velocity=100, channel=0, gate_sec=0.30):
    """Python -> JS: ask the Web Audio / Web MIDI shell to play a note."""
    if not IS_WEB:
        return
    try:
        platform.window.KirlianAudio.noteOn(
            int(note), int(velocity), int(channel), float(gate_sec)
        )
    except Exception as exc:  # noqa: BLE001 - surface bridge issues in the console
        print("bridge noteOn failed:", exc)


def bridge_read(name, default=0):
    """JS -> Python: read a value the shell publishes on window.KirlianAudio."""
    if not IS_WEB:
        return default
    try:
        value = getattr(platform.window.KirlianAudio, name)
        return default if value is None else value
    except Exception:  # noqa: BLE001
        return default


async def main():
    pygame.init()
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    pygame.display.set_caption("Kirlian Orbits - pygbag/Vite/WebAudio spike")
    clock = pygame.time.Clock()

    font_big = pygame.font.Font(None, 52)
    font = pygame.font.Font(None, 30)

    note_idx = 0
    sent = 0
    t0 = time.time()
    next_auto = 2.0  # auto-trigger a note every couple seconds

    def trigger():
        nonlocal note_idx, sent
        note = SCALE[note_idx % len(SCALE)]
        note_idx += 1
        sent += 1
        bridge_note_on(note)

    running = True
    while running:
        now = time.time() - t0

        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
                trigger()

        if now >= next_auto:
            next_auto = now + 2.0
            trigger()

        # --- read round-trip values back from the JS shell ---
        heartbeat = int(bridge_read("heartbeat", 0))
        js_played = int(bridge_read("playedCount", 0))
        last_note = int(bridge_read("lastNote", 0))
        status = str(bridge_read("status", "desktop build (no JS bridge)"))

        # --- draw ---
        screen.fill(COLOR_BG)
        cx, cy = WIDTH // 2, HEIGHT // 2 + 20
        ring_r = 200

        pulse = 0.5 + 0.5 * math.sin(now * 3.0)
        pygame.draw.circle(screen, COLOR_TRACK, (cx, cy), ring_r, width=1)

        ang = now * 1.5
        ox = cx + int(ring_r * math.sin(ang))
        oy = cy - int(ring_r * math.cos(ang))
        pygame.draw.line(screen, COLOR_PRIMARY, (cx, cy), (ox, oy), 3)
        pygame.draw.circle(screen, COLOR_PINK, (cx, cy), ring_r, width=3)
        pygame.draw.circle(screen, COLOR_EMERALD, (ox, oy), 14 + int(8 * pulse))

        title = font_big.render("KIRLIAN ORBITS - web seam spike", True, COLOR_PRIMARY)
        screen.blit(title, (cx - title.get_width() // 2, 36))

        lines = [
            ("Click anywhere to trigger a note  (Python -> JS -> Web Audio)", COLOR_TEXT),
            (f"bridge status:  {status}", COLOR_EMERALD),
            (f"notes sent (Python): {sent}     confirmed by JS: {js_played}", COLOR_TEXT),
            (f"last note echoed back from JS:  {last_note}", COLOR_AMBER),
            (f"JS heartbeat counter (JS -> Python):  {heartbeat}", COLOR_MUTED),
        ]
        y = cy + ring_r + 40
        for text, color in lines:
            surf = font.render(text, True, color)
            screen.blit(surf, (cx - surf.get_width() // 2, y))
            y += 34

        pygame.display.flip()
        clock.tick(60)
        # CRITICAL for pygbag: yield to the browser event loop every frame.
        await asyncio.sleep(0)


asyncio.run(main())
