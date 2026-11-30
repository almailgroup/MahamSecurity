import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class UpdateDetailView extends StatelessWidget {
  const UpdateDetailView({super.key, required this.versionData});

  final AppVersionData versionData;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final textTheme = context.theme.textTheme;

    return SafeArea(
      bottom: false,
      minimum: const EdgeInsets.all(Spacing.large),
      child: CompatConstrainedBox(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Flexible(child: SvgImageFromAsset.square(VectorImages.appUpdate, size: 360)),
            DefaultTextStyle.merge(
              textAlign: TextAlign.center,
              child: Column(
                spacing: Spacing.medium,
                children: [
                  Text(localizations.updateAvailableTitle(versionData.version), style: textTheme.titleLarge),
                  Text(localizations.updateAvailableDescription, style: textTheme.bodyLarge),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
