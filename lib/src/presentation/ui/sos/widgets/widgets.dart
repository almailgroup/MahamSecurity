import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

void sosDialog(BuildContext context) {
  showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: 'Emergency',
        description: 'Are you sure you want to send an SOS alert?',
        action: Row(
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.onPrimaryContainer),
                child: const Text('No'),
              ),
            ),
            const Gap(Spacing.small),
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                  showSuccessMessage(context: context, content: 'SOS alert sent successfully.');
                },
                style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.error),
                child: const Text('Yes'),
              ),
            ),
          ],
        ),
      );
    },
  );
}
