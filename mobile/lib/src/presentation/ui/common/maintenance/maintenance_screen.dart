import 'package:flutter/material.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class MaintenanceScreen extends StatelessWidget {
  const MaintenanceScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return PopScope(
      canPop: false,
      child: Scaffold(
        body: SafeArea(
          bottom: false,
          minimum: const EdgeInsets.all(Spacing.large),
          child: EmptyDataView(
            icon: const SvgImageFromAsset.square(VectorImages.maintenance, size: 240),
            title: localizations.underMaintenanceTitle,
            description: localizations.underMaintenanceDescription,
          ),
        ),
      ),
    );
  }
}
