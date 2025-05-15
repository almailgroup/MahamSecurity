import 'package:device_preview/device_preview.dart';
import 'package:security_saas/bootstrap.dart';
import 'package:security_saas/src/app/security_saas_app.dart';

void main() {
  bootstrap(() => DevicePreview(enabled: false, builder: (context) => const SecuritySaasApp()));
}
