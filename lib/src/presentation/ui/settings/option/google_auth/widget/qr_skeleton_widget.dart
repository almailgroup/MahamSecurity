import 'dart:math';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

/// Animated QR-code skeleton shown while the real QR code is being generated.
///
/// Renders a Version-2 QR layout (25×25 modules) with:
///   • Three finder squares drawn as **whole units** (outer rounded border +
///     inner filled square) — exactly like a real QR corner marker.
///   • One 5×5 alignment pattern (bottom-right, as per spec)
///   • Timing strips on row 6 and column 6
///   • ~50 % pseudo-random data modules in the remaining area
///   • A diagonal shimmer wave sweeping each pixel individually
class QrSkeletonWidget extends StatefulWidget {
  const QrSkeletonWidget({super.key, this.size = 200});

  final double size;

  @override
  State<QrSkeletonWidget> createState() => _QrSkeletonWidgetState();
}

class _QrSkeletonWidgetState extends State<QrSkeletonWidget> with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late List<List<bool>> _grid;

  // Version-2 QR code ⟹ 25 × 25 modules
  static const int _n = 25;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500))..repeat();
    _grid = _buildGrid();
  }

  List<List<bool>> _buildGrid() {
    final rng = Random(7); // fixed seed → stable frame-to-frame
    final g = List.generate(_n, (_) => List.filled(_n, false));

    // ── Finder pattern (7×7): outer ring + inner 3×3 ───────────────────────
    void finder(int r0, int c0) {
      for (int r = 0; r < 7; r++) {
        for (int c = 0; c < 7; c++) {
          final outerRing = r == 0 || r == 6 || c == 0 || c == 6;
          final innerBox = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          if (outerRing || innerBox) g[r0 + r][c0 + c] = true;
        }
      }
    }

    finder(0, 0); // top-left
    finder(0, _n - 7); // top-right
    finder(_n - 7, 0); // bottom-left

    // ── Timing strips (alternating, row 6 and col 6) ──────────────────────
    for (int i = 8; i < _n - 8; i++) {
      if (i.isEven) {
        g[6][i] = true;
        g[i][6] = true;
      }
    }

    // ── Alignment pattern (5×5) centred at (16, 16) for Version 2 ─────────
    void alignment(int cr, int cc) {
      for (int r = cr - 2; r <= cr + 2; r++) {
        for (int c = cc - 2; c <= cc + 2; c++) {
          final outerRing = r == cr - 2 || r == cr + 2 || c == cc - 2 || c == cc + 2;
          final centre = r == cr && c == cc;
          if (outerRing || centre) g[r][c] = true;
        }
      }
    }

    alignment(16, 16);

    // ── Format info strip (dark module, always set) ────────────────────────
    g[8][_n - 8] = true;

    // ── Pseudo-random data modules (~50 % density) ─────────────────────────
    // Reserve 9-module wide strips around all three finders + timing row/col.
    for (int r = 0; r < _n; r++) {
      for (int c = 0; c < _n; c++) {
        if (g[r][c]) continue; // already set (finder / timing / alignment)

        // Skip separator + format zones around finders
        final inTLSep = r <= 8 && c <= 8;
        final inTRSep = r <= 8 && c >= _n - 9;
        final inBLSep = r >= _n - 9 && c <= 8;

        if (inTLSep || inTRSep || inBLSep) continue;

        // Skip timing lines
        if (r == 6 || c == 6) continue;

        // ~52 % fill to visually match a real QR code data density
        if (rng.nextDouble() < 0.52) g[r][c] = true;
      }
    }

    return g;
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = context.colorScheme;

    return ConstrainedBox(
      constraints: BoxConstraints.loose(Size.square(widget.size)),
      child: AspectRatio(
        aspectRatio: 1,
        child: Material(
          color: cs.surface,
          borderRadius: ShapeBorderRadius.medium,
          clipBehavior: Clip.antiAlias,
          child: AnimatedBuilder(
            animation: _controller,
            builder: (context, _) => CustomPaint(
              painter: _QrShimmerPainter(
                grid: _grid,
                n: _n,
                progress: _controller.value,
                baseColor: cs.surfaceContainerHighest,
                highlightColor: cs.tertiaryFixed,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ────────────────────────────────────────────────────────────────────────────
class _QrShimmerPainter extends CustomPainter {
  const _QrShimmerPainter({
    required this.grid,
    required this.n,
    required this.progress,
    required this.baseColor,
    required this.highlightColor,
  });

  final List<List<bool>> grid;
  final int n;
  final double progress;
  final Color baseColor;
  final Color highlightColor;

  // The three finder pattern origins (top-left corner of each 7×7 block)
  static const _finderOrigins = [
    (0, 0), // top-left
    (0, 18), // top-right  (n-7 = 25-7 = 18)
    (18, 0), // bottom-left
  ];

  /// Returns the shimmer colour for a given canvas position [cx, cy].
  Color _shimmerColor(double cx, double cy, double inner) {
    final waveCenter = (progress * 3.0 - 1.0) * inner;
    final waveHalfWidth = inner * 0.45;
    final diagPos = cx + cy;
    final dist = (diagPos - waveCenter).abs();
    final t = (1.0 - (dist / waveHalfWidth).clamp(0.0, 1.0));
    final factor = t * t * (3.0 - 2.0 * t);
    return Color.lerp(baseColor, highlightColor, factor)!;
  }

  @override
  void paint(Canvas canvas, Size size) {
    const pad = 14.0;
    final inner = size.width - pad * 2;
    final cell = inner / n;

    final dotR = cell * 0.35;

    final paint = Paint()..style = PaintingStyle.fill;

    // ── 1. Draw data modules & timing strips & alignment (all non-finder) ──
    for (int r = 0; r < n; r++) {
      for (int c = 0; c < n; c++) {
        if (!grid[r][c]) continue;

        // Skip cells that belong to a finder pattern — drawn separately below
        if (_isFinderCell(r, c)) continue;

        final cx = pad + c * cell + cell / 2;
        final cy = pad + r * cell + cell / 2;

        paint.color = _shimmerColor(cx - pad, cy - pad, inner);

        // Alignment pattern cells → small rounded squares
        if (_isAlignmentCell(r, c)) {
          final half = cell * 0.42;
          canvas.drawRRect(
            RRect.fromRectAndRadius(
              Rect.fromCenter(center: Offset(cx, cy), width: half * 2, height: half * 2),
              Radius.circular(half * 0.35),
            ),
            paint,
          );
        } else {
          // Data / timing → circular dot
          canvas.drawCircle(Offset(cx, cy), dotR, paint);
        }
      }
    }

    // ── 2. Draw each finder pattern as ONE cohesive unit ───────────────────
    //
    //  A real QR finder looks like:
    //    ┌───────────────┐   ← outer border (1-module thick)
    //    │               │
    //    │   ┌───────┐   │   ← inner filled square (3×3 modules)
    //    │   │ █████ │   │
    //    │   └───────┘   │
    //    │               │
    //    └───────────────┘
    //
    //  We replicate this by:
    //    a) filled outer 7×7 rounded rect  (the dark border)
    //    b) white-background 5×5 rounded rect  (the light separator ring)
    //    c) filled inner 3×3 rounded rect  (the dark centre)
    //
    //  Each piece uses the shimmer colour sampled at its centre.

    for (final (fr, fc) in _finderOrigins) {
      // The 7×7 zone anchor in canvas coords
      final zoneX = pad + fc * cell;
      final zoneY = pad + fr * cell;

      // Draw at 62 % of the 7-cell zone, anchored to the outer corner
      // (mirrors how real QR finder squares sit flush at the corner edge).
      const finderScale = 0.62;
      final drawnSize = 7 * cell * finderScale; // ≈ 4.34 cells wide
      // Anchor top-left finder to top-left; top-right to top-right; bottom-left to bottom-left.
      final x0 = (fc == 0) ? zoneX : zoneX + (7 * cell - drawnSize);
      final y0 = (fr == 0) ? zoneY : zoneY + (7 * cell - drawnSize);

      // Shimmer colour sampled at zone centre
      final zoneCx = zoneX + 7 * cell / 2 - pad;
      final zoneCy = zoneY + 7 * cell / 2 - pad;
      final shimmer = _shimmerColor(zoneCx, zoneCy, inner);

      // Border thickness = 1/7 of drawnSize (≈ 1 scaled module)
      final borderW = drawnSize / 7;
      final outerRadius = borderW * 0.9; // subtle rounding, matches real QR

      // ── a) Outer filled rounded rect ──────────────────────────────────
      paint
        ..style = PaintingStyle.fill
        ..color = shimmer;
      canvas.drawRRect(
        RRect.fromRectAndRadius(Rect.fromLTWH(x0, y0, drawnSize, drawnSize), Radius.circular(outerRadius)),
        paint,
      );

      // ── b) Background "ring" cutout (inset by 1 scaled module) ────────
      paint.color = baseColor;
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(x0 + borderW, y0 + borderW, drawnSize - borderW * 2, drawnSize - borderW * 2),
          Radius.circular(outerRadius * 0.4),
        ),
        paint,
      );

      // ── c) Inner filled square (centred, 3/7 of drawnSize) ────────────
      final innerSize = drawnSize * 3 / 7;
      final innerOffset = (drawnSize - innerSize) / 2;
      paint.color = shimmer;
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(x0 + innerOffset, y0 + innerOffset, innerSize, innerSize),
          Radius.circular(outerRadius * 0.5),
        ),
        paint,
      );
    }
  }

  /// Returns true when [r],[c] falls inside one of the three 7×7 finder zones.
  bool _isFinderCell(int r, int c) {
    if (r < 7 && c < 7) return true; // top-left
    if (r < 7 && c >= n - 7) return true; // top-right
    if (r >= n - 7 && c < 7) return true; // bottom-left
    return false;
  }

  /// Returns true for cells in the 5×5 alignment pattern centred at (16,16).
  bool _isAlignmentCell(int r, int c) => r >= 14 && r <= 18 && c >= 14 && c <= 18;

  @override
  bool shouldRepaint(_QrShimmerPainter old) =>
      old.progress != progress || old.baseColor != baseColor || old.highlightColor != highlightColor;
}
