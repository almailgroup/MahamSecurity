import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

Future<String?> showClosePeerVerificationSheet(BuildContext context) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheetContext) => const _ClosePeerVerificationSheet(),
  );
}

class _ClosePeerVerificationSheet extends StatefulWidget {
  const _ClosePeerVerificationSheet();

  @override
  State<_ClosePeerVerificationSheet> createState() => _ClosePeerVerificationSheetState();
}

class _ClosePeerVerificationSheetState extends State<_ClosePeerVerificationSheet> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.small),
            child: Text(l10n.close, style: context.textTheme.titleMedium),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
            child: CommonTextField(
              controller: _controller,
              hintText: l10n.peerVerificationReviewNote,
              keyboardType: TextInputType.multiline,
              maxLines: 4,
              maxLength: 500,
              textInputAction: TextInputAction.newline,
            ),
          ),
          const Gap(Spacing.medium),
          BottomButtonView(
            child: Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    style: ElevatedButtonNeutralStyle(context),
                    onPressed: () => context.pop(),
                    child: Text(l10n.cancel),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: () => context.pop(_controller.text.trim()),
                    child: Text(l10n.close),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
