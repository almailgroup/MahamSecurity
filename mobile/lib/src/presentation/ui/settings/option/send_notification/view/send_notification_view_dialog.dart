import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/services/network/request/send_notification_request.dart';
import 'package:security_saas/src/data/services/network/response/send_notification_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/logic/send_notification_form_state.dart'
    show sendNotificationLanguageCodes;
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/widgets/widgets.dart';

Future<void> showSendNotificationViewDialog(BuildContext context, SendNotificationData data) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) => _SendNotificationViewDialog(data: data),
  );
}

class _SendNotificationViewDialog extends StatefulWidget {
  const _SendNotificationViewDialog({required this.data});

  final SendNotificationData data;

  @override
  State<_SendNotificationViewDialog> createState() => _SendNotificationViewDialogState();
}

class _SendNotificationViewDialogState extends State<_SendNotificationViewDialog> with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  late String _currentLanguageCode;

  @override
  void initState() {
    super.initState();
    _currentLanguageCode = sendNotificationLanguageCodes.first;
    _tabController = TabController(length: sendNotificationLanguageCodes.length, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final data = widget.data;
    final targetLabel = sendNotificationTargetLabel(l10n, data.targetType);
    final targetGroupLabel = data.targetType == SendTargetType.guard.value
        ? l10n.employee
        : (data.targetType == SendTargetType.company.value ? l10n.roles : targetLabel);
    final selectedTargetNames = data.selectedTargetNames;
    final recipientNames = data.recipients
        .map((recipient) => recipient.name ?? '')
        .where((name) => name.isNotEmpty)
        .join(', ');
    final recipientsValue = recipientNames.isEmpty
        ? l10n.recipientsCount(data.recipientCount)
        : '${l10n.recipientsCount(data.recipientCount)}: $recipientNames';
    final title = data.resolvedTitle(_currentLanguageCode);
    final description = data.resolvedDescription(_currentLanguageCode);

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xxLarge),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 620),
        child: Padding(
          padding: PaddingValue.medium,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(child: Text(l10n.viewNotification, style: context.textTheme.titleMedium)),
                  IconButton(onPressed: () => context.pop(), icon: const Icon(Icons.close)),
                ],
              ),
              const Gap(Spacing.small),
              Flexible(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: Spacing.medium,
                    children: [
                      _DetailRow(label: l10n.sendTo, value: targetLabel),
                      if (selectedTargetNames.isNotEmpty)
                        _DetailRow(label: targetGroupLabel, value: selectedTargetNames),
                      _DetailRow(label: l10n.recipients, value: recipientsValue),
                      _DetailRow(label: l10n.sentAt, value: formatSendNotificationDateTime(context, data.createdAt)),
                      const CommonDivider(paddingSize: Spacing.none),
                      Text(
                        l10n.contentByLanguage,
                        style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      FillTabBar(
                        controller: _tabController,
                        onTap: (index) => setState(() => _currentLanguageCode = sendNotificationLanguageCodes[index]),
                        tabs: sendNotificationLanguageCodes.map((code) => Tab(text: code.toUpperCase())).toList(),
                      ),
                       _DetailRow(
                        label: l10n.title,
                        value: title.isNotEmpty ? title : '-',
                        contentDirection: textDirectionForLang(_currentLanguageCode),
                      ),
                      _DetailRow(
                        label: l10n.description,
                        value: description.isNotEmpty ? description : '-',
                        contentDirection: textDirectionForLang(_currentLanguageCode),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value, this.contentDirection});

  final String label;
  final String value;
  final TextDirection? contentDirection;

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;
    final valueWidget = Text(value, style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: Spacing.xSmall,
      children: [
        Text(label, style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.6))),
        contentDirection != null
            ? Directionality(textDirection: contentDirection!, child: Align(alignment: AlignmentDirectional.centerStart, child: valueWidget))
            : valueWidget,
      ],
    );
  }
}
