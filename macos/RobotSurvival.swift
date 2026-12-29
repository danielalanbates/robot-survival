// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Native macOS WKWebView host wrapping the self-contained Robot Survival web bundle.

import Cocoa
import WebKit

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
  private var window: NSWindow!
  private var webView: WKWebView!

  func applicationDidFinishLaunching(_ notification: Notification) {
    let config = WKWebViewConfiguration()
    config.mediaTypesRequiringUserActionForPlayback = []

    webView = WKWebView(frame: .zero, configuration: config)
    webView.setValue(false, forKey: "drawsBackground")

    let screenFrame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    let w = min(1440.0, screenFrame.width * 0.9)
    let h = w * (9.0 / 16.0)
    let x = screenFrame.midX - w / 2.0
    let y = screenFrame.midY - h / 2.0

    window = NSWindow(
      contentRect: NSRect(x: x, y: y, width: w, height: h),
      styleMask: [.titled, .closable, .miniaturizable, .resizable],
      backing: .buffered,
      defer: false
    )
    window.title = "Robot Survival"
    window.backgroundColor = NSColor(red: 0.03, green: 0.04, blue: 0.08, alpha: 1.0)
    window.contentAspectRatio = NSSize(width: 16, height: 9)
    window.contentView = webView
    window.delegate = self
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)

    if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
      webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    }
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
    return true
  }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.setActivationPolicy(.regular)
app.delegate = delegate
app.run()
