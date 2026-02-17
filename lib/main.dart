import 'package:flutter/material.dart';
import 'package:security_saas/bootstrap.dart';
import 'package:security_saas/src/app/security_saas_app.dart';

void main() {
  final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

  bootstrap(() => SecuritySaasApp(navigatorKey: navigatorKey), navigatorKey: navigatorKey);
}
