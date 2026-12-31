import XCTest

/// The finger of `macos-install-iphone.mjs`: touches the screen of the simulator as the script on the Mac tells it. What
/// the touch has changed is not its business: the script asks the page. An order and its answer are lines of JSON.
final class FingerTests: XCTestCase {
  private struct Order: Decodable {
    let kind: String
    // Points of the screen, seconds.
    var x: Double?
    var y: Double?
    var toX: Double?
    var toY: Double?
    var seconds: Double?
    var scale: Double?
    var velocity: Double?
  }

  /// What XCTest has said against the last touch.
  private var complaints: [String] = []

  override func record(_ issue: XCTIssue) {
    complaints.append(issue.compactDescription)
    super.record(issue)
  }

  @MainActor
  func testFollowOrders() throws {
    // A touch that failed is told to the script, and the next order is awaited.
    continueAfterFailure = true

    // A plain connection: requests over http may be forbidden to the runner by App Transport Security.
    var inputStream: InputStream?
    var outputStream: OutputStream?
    Stream.getStreamsToHost(withName: "127.0.0.1", port: 5184, inputStream: &inputStream, outputStream: &outputStream)
    let input = try XCTUnwrap(inputStream)
    let output = try XCTUnwrap(outputStream)
    input.open()
    output.open()

    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    safari.activate()
    let inFront = safari.wait(for: .runningForeground, timeout: 60)
    let screen = safari.frame
    try send(["inFront": inFront, "width": Double(screen.width), "height": Double(screen.height), "complaints": complaints], to: output)

    while let line = try nextLine(of: input) {
      let order = try JSONDecoder().decode(Order.self, from: line)
      complaints = []
      let seen = obey(order, in: safari)
      try send(["seen": seen, "complaints": complaints], to: output)
    }
  }

  @MainActor
  private func obey(_ order: Order, in safari: XCUIApplication) -> String {
    let corner = safari.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0))
    let place = corner.withOffset(CGVector(dx: order.x ?? 0, dy: order.y ?? 0))
    switch order.kind {
    case "tap":
      place.tap()
    case "doubleTap":
      place.doubleTap()
    case "hold":
      place.press(forDuration: order.seconds ?? 1)
    case "drag":
      let end = corner.withOffset(CGVector(dx: order.toX ?? 0, dy: order.toY ?? 0))
      place.press(forDuration: 0.05, thenDragTo: end, withVelocity: .slow, thenHoldForDuration: 0.1)
    case "pinch":
      // Two fingers around the middle of the screen.
      safari.pinch(withScale: CGFloat(order.scale ?? 1), velocity: CGFloat(order.velocity ?? 1))
    case "describe":
      return safari.debugDescription
    default:
      XCTFail("unknown order: \(order.kind)")
    }
    return ""
  }

  /// The next order, or `nil` when the script has closed the connection. A read ends with an error after 75 seconds of
  /// silence, so the script sends an empty line now and then.
  private func nextLine(of input: InputStream) throws -> Data? {
    var line = Data()
    var byte: UInt8 = 0
    while true {
      let count = input.read(&byte, maxLength: 1)
      if count < 0 { throw input.streamError ?? CocoaError(.fileReadUnknown) }
      if count == 0 { return nil }
      if byte != UInt8(ascii: "\n") {
        line.append(byte)
      } else if !line.isEmpty {
        return line
      }
    }
  }

  private func send(_ answer: [String: Any], to output: OutputStream) throws {
    var bytes = try [UInt8](JSONSerialization.data(withJSONObject: answer))
    bytes.append(UInt8(ascii: "\n"))
    while !bytes.isEmpty {
      let sent = output.write(bytes, maxLength: bytes.count)
      guard sent > 0 else { throw output.streamError ?? CocoaError(.fileWriteUnknown) }
      bytes.removeFirst(sent)
    }
  }
}
