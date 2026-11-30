import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/services/network/response/send_email_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/document_view.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/add/logic/send_email_form_state.dart'
    show sendEmailLanguageCodes;
import 'package:security_saas/src/presentation/ui/settings/option/send_email/widgets/widgets.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

Future<void> showSendEmailViewDialog(BuildContext context, SendEmailData data) {
  return showDialog<void>(context: context, builder: (dialogContext) => _SendEmailViewDialog(data: data));
}

class _SendEmailViewDialog extends StatefulWidget {
  const _SendEmailViewDialog({required this.data});

  final SendEmailData data;

  @override
  State<_SendEmailViewDialog> createState() => _SendEmailViewDialogState();
}

class _SendEmailViewDialogState extends State<_SendEmailViewDialog> with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  late String _currentLanguageCode;

  @override
  void initState() {
    super.initState();
    _currentLanguageCode = sendEmailLanguageCodes.first;
    _tabController = TabController(length: sendEmailLanguageCodes.length, vsync: this);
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
    final isCompanyTarget = data.isCompanyTarget;
    final targetLabel = sendEmailTargetLabel(l10n, data.targetType);
    final targetGroupLabel = isCompanyTarget ? l10n.roles : targetLabel;
    final selectedTargetNames = data.selectedTargetNames;
    final recipientNames = data.recipients.map((recipient) => recipient.name ?? '').where((name) => name.isNotEmpty).join(', ');
    final subject = data.resolvedSubject(_currentLanguageCode);
    final description = data.resolvedDescription(_currentLanguageCode);
    final attachmentPaths = data.attachments.map((doc) => doc.path ?? '').where((path) => path.isNotEmpty).toList();

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xxLarge),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 680),
        child: Padding(
          padding: PaddingValue.medium,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(child: Text(l10n.viewEmail, style: context.textTheme.titleMedium)),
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
                      _DetailRow(label: l10n.visibleTo, value: targetLabel),
                      if (selectedTargetNames.isNotEmpty)
                        _DetailRow(label: targetGroupLabel, value: selectedTargetNames),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: Spacing.xSmall,
                        children: [
                          Text(l10n.recipients, style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.6))),
                          Text(l10n.recipientsCount(data.recipientCount), style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500)),
                          if (recipientNames.isNotEmpty)
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
                              decoration: BoxDecoration(
                                border: Border.all(color: context.colorScheme.outlineVariant),
                                borderRadius: BorderRadius.circular(Spacing.small),
                              ),
                              child: Text(recipientNames, style: context.textTheme.bodyMedium),
                            ),
                        ],
                      ),
                      _DetailRow(label: l10n.sentAt, value: formatSendEmailDateTime(context, data.createdAt)),
                      const CommonDivider(paddingSize: Spacing.none),
                      Text(
                        l10n.contentByLanguage,
                        style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      FillTabBar(
                        controller: _tabController,
                        onTap: (index) => setState(() => _currentLanguageCode = sendEmailLanguageCodes[index]),
                        tabs: sendEmailLanguageCodes.map((code) => Tab(text: code.toUpperCase())).toList(),
                      ),
                      _DetailRow(
                        label: l10n.subject,
                        value: subject.isNotEmpty ? subject : '-',
                        contentDirection: textDirectionForLang(_currentLanguageCode),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: Spacing.xSmall,
                        children: [
                          Text(
                            l10n.description,
                            style: context.textTheme.bodySmall?.copyWith(
                              color: context.colorScheme.onSurface.applyOpacity(0.6),
                            ),
                          ),
                          // Value — content-language direction.
                          Directionality(
                            textDirection: textDirectionForLang(_currentLanguageCode),
                            child: Align(
                              alignment: AlignmentDirectional.centerStart,
                              child: description.isNotEmpty
                                  ? QuillReadMoreViewer(
                                      key: ValueKey(_currentLanguageCode),
                                      rawDescription: description,
                                      showReadMore: false,
                                    )
                                  : Text(
                                      '-',
                                      style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
                                    ),
                            ),
                          ),
                        ],
                      ),
                      if (attachmentPaths.isNotEmpty) ...[
                        const CommonDivider(paddingSize: Spacing.none),
                        Text(
                          l10n.attachments(attachmentPaths.length),
                          style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                        ),
                        CommonCard(
                          child: Padding(
                            padding: PaddingValue.medium,
                            child: BuildFileGrid(
                              selectImageList: attachmentPaths,
                              showUploadFileButton: false,
                              showRemoveImageButton: false,
                              onRemoveFile: (_) {},
                              onAddMoreDocuments: () {},
                              onDocumentTap: (filePath) => Navigator.of(context, rootNavigator: true).push<void>(
                                MaterialPageRoute(builder: (_) => DocumentView(filePath: filePath)),
                              ),
                            ),
                          ),
                        ),
                      ],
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
