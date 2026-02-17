import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/helper/notification_helper.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late Animation<double> _circleAnimation;
  late ImageProvider logoProvider;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: Durations.short4);
    _controller.forward();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final size = context.mediaQuerySize;
    final maxRadius = size.longestSide / 2;
    _circleAnimation = Tween<double>(
      begin: maxRadius * 1.1,
      end: 0,
    ).animate(CurvedAnimation(parent: _controller, curve: Curves.easeInOut));

    logoProvider = const AssetImage(AppImages.splashAnimation);
    precacheImage(logoProvider, context);

    _timer ??= Timer(const Duration(seconds: 3), () {
      if (!mounted) return;

      if (!NotificationHelper.isNavigateFromNotification) _shouldNavigate();
      NotificationHelper.isNavigateFromNotification = false;
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _shouldNavigate() {
    context.go('/intro');
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarBrightness: Brightness.dark,
        statusBarIconBrightness: Brightness.dark,
        systemNavigationBarColor: Colors.transparent,
        systemNavigationBarDividerColor: Colors.transparent,
        systemNavigationBarIconBrightness: Brightness.light,
        systemNavigationBarContrastEnforced: false,
        systemStatusBarContrastEnforced: false,
      ),
      child: Scaffold(
        body: AnimatedBuilder(
          animation: _circleAnimation,
          builder: (context, child) {
            // Calculate text position and opacity based on circle animation
            final textOpacity = _calculateTextOpacity(_circleAnimation.value);
            final l10n = context.localizations;
            return CustomPaint(
              painter: _CirclePainter(color: context.colorScheme.surface, radius: _circleAnimation.value),
              child: Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Image(image: logoProvider, width: 150),
                    const Gap(Spacing.xxxLarge),
                    AnimatedOpacity(
                      opacity: textOpacity,
                      duration: Durations.short4,
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(l10n.appName, style: context.textTheme.headlineMedium),
                          const Gap(Spacing.xSmall),
                          Text(l10n.securingTheWorldDigitally, style: context.textTheme.bodyMedium),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  // Helper function to calculate text opacity
  double _calculateTextOpacity(double circleRadius) {
    const maxRadius = 100.0;
    const startFadeInRadius = maxRadius * 0.7;

    if (circleRadius < startFadeInRadius) {
      return 1.0;
    } else {
      return 0;
    }
  }
}

class _CirclePainter extends CustomPainter {
  _CirclePainter({required this.color, required this.radius});

  final double radius;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    canvas.drawCircle(center, radius, Paint()..color = color);
  }

  @override
  bool shouldRepaint(covariant _CirclePainter oldDelegate) =>
      runtimeType != oldDelegate.runtimeType || radius != oldDelegate.radius || color != oldDelegate.color;
}
