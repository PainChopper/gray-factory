import CoreGraphics
import Foundation

// The mouse of the Mac over the window of Simulator, where a press is a touch of the phone. It makes the two taps that XCTest
// cannot: its `doubleTap()` leaves no time between them, and two calls of `tap()` leave too much.
//   mouse window         the windows of Simulator, and whether macOS lets this program press
//   mouse tap X Y COUNT  taps at a point of the Mac's screen, 100 ms apart

func simulatorWindows() -> [[String: Any]] {
  let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
  return windows.compactMap { window in
    guard window[kCGWindowOwnerName as String] as? String == "Simulator", window[kCGWindowLayer as String] as? Int == 0 else { return nil }
    return window[kCGWindowBounds as String] as? [String: Any]
  }
}

func post(_ type: CGEventType, at place: CGPoint) {
  CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: place, mouseButton: .left)?.post(tap: .cghidEventTap)
}

let words = CommandLine.arguments
if words.count == 5, words[1] == "tap", let x = Double(words[2]), let y = Double(words[3]), let count = Int(words[4]) {
  let place = CGPoint(x: x, y: y)
  post(.mouseMoved, at: place)
  usleep(200_000)
  for _ in 0..<count {
    post(.leftMouseDown, at: place)
    usleep(50_000)
    post(.leftMouseUp, at: place)
    usleep(100_000)
  }
} else if words.count == 2, words[1] == "window" {
  let screen = CGDisplayBounds(CGMainDisplayID())
  let seen: [String: Any] = ["allowed": CGPreflightPostEventAccess(), "screen": [Double(screen.width), Double(screen.height)], "windows": simulatorWindows()]
  let line = try JSONSerialization.data(withJSONObject: seen)
  print(String(decoding: line, as: UTF8.self))
} else {
  print("usage: mouse window | mouse tap X Y COUNT")
  exit(2)
}
