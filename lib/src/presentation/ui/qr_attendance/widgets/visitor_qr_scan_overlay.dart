import 'package:flutter/material.dart';
import 'package:gap/gap.dart';

/// Scan-frame overlay for the visitor QR flow — black surround, dark-gray
/// corner brackets, and an in-frame permission-denied placeholder.
class VisitorQrScanOverlay extends StatelessWidget {
  const VisitorQrScanOverlay({
    super.key,
    required this.frameSize,
    required this.showPermissionDenied,
    required this.permissionMessage,
  });

  static const _cornerColor = Color(0xFF3D3D3D);
  static const _frameFillColor = Color(0xFFC8C8C8);

  final double frameSize;
  final bool showPermissionDenied;
  final String permissionMessage;

  @override
  Widget build(BuildContext context) {
    const cornerLen = 32.0;
    const strokeWidth = 3.5;
    const radius = 16.0;

    return Stack(
      children: [
        ColorFiltered(
          colorFilter: const ColorFilter.mode(Colors.black, BlendMode.srcOut),
          child: Stack(
            children: [
              const SizedBox.expand(child: ColoredBox(color: Colors.black)),
              Center(
                child: Container(
                  width: frameSize,
                  height: frameSize,
                  decoration: BoxDecoration(
                    color: Colors.black,
                    borderRadius: BorderRadius.circular(radius),
                  ),
                ),
              ),
            ],
          ),
        ),
        if (showPermissionDenied)
          Center(
            child: Container(
              width: frameSize,
              height: frameSize,
              padding: const EdgeInsets.symmetric(horizontal: 24),
              decoration: BoxDecoration(
                color: _frameFillColor,
                borderRadius: BorderRadius.circular(radius),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.camera_alt_outlined, color: Colors.white.withValues(alpha: 0.85), size: 64),
                  const Gap(16),
                  Text(
                    permissionMessage,
                    style: const TextStyle(color: Colors.white, fontSize: 16, height: 1.4),
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          ),
        Center(
          child: SizedBox(
            width: frameSize,
            height: frameSize,
            child: const CustomPaint(
              painter: _VisitorCornerPainter(
                color: _cornerColor,
                cornerLen: cornerLen,
                strokeWidth: strokeWidth,
                radius: radius,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _VisitorCornerPainter extends CustomPainter {
  const _VisitorCornerPainter({
    required this.color,
    required this.cornerLen,
    required this.strokeWidth,
    required this.radius,
  });

  final Color color;
  final double cornerLen;
  final double strokeWidth;
  final double radius;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = strokeWidth
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    final w = size.width;
    final h = size.height;
    final r = radius;

    canvas.drawPath(
      Path()
        ..moveTo(0, cornerLen + r)
        ..lineTo(0, r)
        ..arcToPoint(Offset(r, 0), radius: Radius.circular(r))
        ..lineTo(cornerLen + r, 0),
      paint,
    );

    canvas.drawPath(
      Path()
        ..moveTo(w - cornerLen - r, 0)
        ..lineTo(w - r, 0)
        ..arcToPoint(Offset(w, r), radius: Radius.circular(r))
        ..lineTo(w, cornerLen + r),
      paint,
    );

    canvas.drawPath(
      Path()
        ..moveTo(w, h - cornerLen - r)
        ..lineTo(w, h - r)
        ..arcToPoint(Offset(w - r, h), radius: Radius.circular(r))
        ..lineTo(w - cornerLen - r, h),
      paint,
    );

    canvas.drawPath(
      Path()
        ..moveTo(cornerLen + r, h)
        ..lineTo(r, h)
        ..arcToPoint(Offset(0, h - r), radius: Radius.circular(r))
        ..lineTo(0, h - cornerLen - r),
      paint,
    );
  }

  @override
  bool shouldRepaint(_VisitorCornerPainter old) => old.color != color;
}
