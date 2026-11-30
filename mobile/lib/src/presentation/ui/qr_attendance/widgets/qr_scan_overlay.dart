import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';

/// Animated scan-frame overlay drawn on top of the camera preview.
/// Shows four corner brackets + a scanning laser line animation.
class QrScanOverlay extends StatefulWidget {
  const QrScanOverlay({super.key});

  @override
  State<QrScanOverlay> createState() => _QrScanOverlayState();
}

class _QrScanOverlayState extends State<QrScanOverlay> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _laserAnim;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(seconds: 2))..repeat(reverse: true);
    _laserAnim = Tween<double>(begin: 0, end: 1).animate(CurvedAnimation(parent: _controller, curve: Curves.easeInOut));
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final frameSize = size.width * 0.70;
    const cornerLen = 32.0;
    const strokeWidth = 3.5;
    final cornerColor = Theme.of(context).colorScheme.primary;

    return Stack(
      children: [
        // Dim surroundings
        ColorFiltered(
          colorFilter: ColorFilter.mode(context.theme.colorScheme.onTertiary, BlendMode.srcOut),
          child: Stack(
            children: [
              const SizedBox.expand(),
              Center(
                child: Container(
                  width: frameSize,
                  height: frameSize,
                  decoration: BoxDecoration(
                    color: context.theme.colorScheme.onTertiary,
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
              ),
            ],
          ),
        ),

        // Corner brackets
        Center(
          child: SizedBox(
            width: frameSize,
            height: frameSize,
            child: CustomPaint(
              painter: _CornerPainter(color: cornerColor, cornerLen: cornerLen, strokeWidth: strokeWidth, radius: 16),
            ),
          ),
        ),

        // Animated laser line inside the frame
        Center(
          child: SizedBox(
            width: frameSize,
            height: frameSize,
            child: AnimatedBuilder(
              animation: _laserAnim,
              builder: (context, _) {
                return CustomPaint(
                  painter: _LaserPainter(progress: _laserAnim.value, color: cornerColor, frameHeight: frameSize),
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}

/// Draws four corner brackets inside the scan frame.
class _CornerPainter extends CustomPainter {
  final Color color;
  final double cornerLen;
  final double strokeWidth;
  final double radius;

  _CornerPainter({required this.color, required this.cornerLen, required this.strokeWidth, required this.radius});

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

    // Top-left
    canvas.drawPath(
      Path()
        ..moveTo(0, cornerLen + r)
        ..lineTo(0, r)
        ..arcToPoint(Offset(r, 0), radius: Radius.circular(r), clockwise: true)
        ..lineTo(cornerLen + r, 0),
      paint,
    );

    // Top-right
    canvas.drawPath(
      Path()
        ..moveTo(w - cornerLen - r, 0)
        ..lineTo(w - r, 0)
        ..arcToPoint(Offset(w, r), radius: Radius.circular(r), clockwise: true)
        ..lineTo(w, cornerLen + r),
      paint,
    );

    // Bottom-right
    canvas.drawPath(
      Path()
        ..moveTo(w, h - cornerLen - r)
        ..lineTo(w, h - r)
        ..arcToPoint(Offset(w - r, h), radius: Radius.circular(r), clockwise: true)
        ..lineTo(w - cornerLen - r, h),
      paint,
    );

    // Bottom-left
    canvas.drawPath(
      Path()
        ..moveTo(cornerLen + r, h)
        ..lineTo(r, h)
        ..arcToPoint(Offset(0, h - r), radius: Radius.circular(r), clockwise: true)
        ..lineTo(0, h - cornerLen - r),
      paint,
    );
  }

  @override
  bool shouldRepaint(_CornerPainter old) => old.color != color;
}

/// Draws a horizontal laser line that moves top → bottom.
class _LaserPainter extends CustomPainter {
  final double progress; // 0..1
  final Color color;
  final double frameHeight;

  _LaserPainter({required this.progress, required this.color, required this.frameHeight});

  @override
  void paint(Canvas canvas, Size size) {
    final y = size.height * progress;
    final paint = Paint()
      ..shader = LinearGradient(
        colors: [color.withAlpha(0), color.withAlpha(220), color.withAlpha(0)],
      ).createShader(Rect.fromLTWH(0, y, size.width, 2))
      ..strokeWidth = 2.5
      ..style = PaintingStyle.stroke;
    canvas.drawLine(Offset(0, y), Offset(size.width, y), paint);
  }

  @override
  bool shouldRepaint(_LaserPainter old) => old.progress != progress;
}
