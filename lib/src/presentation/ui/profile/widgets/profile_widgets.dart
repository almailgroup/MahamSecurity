import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

Future<void> logout(BuildContext context, {required VoidCallback onTap}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.logout, fit: BoxFit.cover),
        title: context.localizations.logout,
        description: context.localizations.logoutDesc,
        action: ElevatedButton(
          onPressed: onTap,
          style: ElevatedButtonPrimaryStyle(context),
          child: Text(context.localizations.logout),
        ),
      );
    },
  );
}
class ShieldClipper extends CustomClipper<Path> {
  @override
  Path getClip(Size size) {
    final path = Path();
    final width = size.width;
    final height = size.height;

    // Top center
    path.moveTo(width * 0.5, 0);

    // Top-right curve to shoulder
    path.lineTo(width * 0.95, height * 0.25);

    // Right side curve to bottom
    path.quadraticBezierTo(width * 0.95, height * 0.75, width * 0.5, height);

    // Left side curve to top-left shoulder
    path.quadraticBezierTo(width * 0.05, height * 0.75, width * 0.05, height * 0.25);

    // Back to top center
    path.lineTo(width * 0.5, 0);

    path.close();
    return path;
  }

  @override
  bool shouldReclip(CustomClipper<Path> oldClipper) => false;
}