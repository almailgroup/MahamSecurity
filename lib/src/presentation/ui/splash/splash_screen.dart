import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/helper/notification_helper.dart';
import 'package:security_saas/src/data/data.dart';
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

    precacheImage(const AssetImage(LogoIcons.appLogo), context);
    precacheImage(const AssetImage(LogoIcons.appLogoLight), context);

    if (_timer == null || _timer?.isActive == false) {
      _timer = Timer(const Duration(seconds: 3), () {
        NotificationHelper.isNavigateFromNotification = false;
        if (!mounted) return;
        _shouldNavigate();
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _shouldNavigate() {
    final repository = RepositoryProvider.of<CommonRepository>(context);
    if (repository.shouldShowIntro()) {
      context.go('/intro');
      return;
    }
    if (repository.shouldShowAuth()) {
      context.go('/login');
      return;
    }
    context.go('/home');
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarBrightness: isDark ? Brightness.dark : Brightness.light,
        statusBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
        systemNavigationBarColor: Colors.transparent,
        systemNavigationBarDividerColor: Colors.transparent,
        systemNavigationBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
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
                    Image.asset(isDark ? LogoIcons.appLogoLight : LogoIcons.appLogo, width: 150),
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

class MissingRouteScreen extends StatelessWidget {
  const MissingRouteScreen({super.key, this.error});

  final Exception? error;

  @override
  Widget build(BuildContext context) {
    final repository = RepositoryProvider.of<CommonRepository>(context);
    final destination = repository.shouldShowAuth() ? '/login' : '/home';
    return Scaffold(
      appBar: AppBar(title: const Text('Page Not Found')),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SelectableText(error?.toString() ?? 'Page not found'),
            TextButton(onPressed: () => context.go(destination), child: const Text('Home')),
          ],
        ),
      ),
    );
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
