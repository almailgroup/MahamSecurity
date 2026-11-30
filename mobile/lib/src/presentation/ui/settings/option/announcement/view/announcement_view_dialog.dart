import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/document_view.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

const List<String> announcementLanguageCodes = ['en', 'ar', 'hi', 'ur'];

Future<void> showAnnouncementViewDialog(BuildContext context, NewsData data) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) => _AnnouncementViewDialog(data: data),
  );
}

class _AnnouncementViewDialog extends StatefulWidget {
  const _AnnouncementViewDialog({required this.data});

  final NewsData data;

  @override
  State<_AnnouncementViewDialog> createState() => _AnnouncementViewDialogState();
}

class _AnnouncementViewDialogState extends State<_AnnouncementViewDialog> with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  late String _currentLanguageCode;

  @override
  void initState() {
    super.initState();
    _currentLanguageCode = announcementLanguageCodes.first;
    _tabController = TabController(length: announcementLanguageCodes.length, vsync: this);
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
    final targetType = UserType.values.firstWhereOrNull((element) => element.value == data.targetType);
    final title = data.resolvedTitle(_currentLanguageCode);
    final description = data.resolvedDescription(_currentLanguageCode);
    final documentPaths = data.document.map((doc) => doc.fileUrl ?? '').where((path) => path.isNotEmpty).toList();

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
                  Expanded(child: Text(l10n.viewAnnouncement, style: context.textTheme.titleMedium)),
                  IconButton(onPressed: () => context.pop(), icon: const Icon(Icons.close)),
                ],
              ),
              const Gap(Spacing.small),
              Expanded(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: Spacing.medium,
                    children: [
                      if (targetType != null) _DetailRow(label: l10n.sendTo, value: targetType.getLocalizedValue()),
                      if (data.createdBy?.name.isNotEmpty ?? false)
                        _DetailRow(label: l10n.sentBy, value: data.createdBy!.name),
                      _DetailRow(label: l10n.sentAt, value: formatNewsDateTime(context, data.createdAt)),
                      const CommonDivider(paddingSize: Spacing.none),
                      Text(
                        l10n.contentByLanguage,
                        style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      FillTabBar(
                        controller: _tabController,
                        onTap: (index) => setState(() => _currentLanguageCode = announcementLanguageCodes[index]),
                        tabs: announcementLanguageCodes.map((code) => Tab(text: code.toUpperCase())).toList(),
                      ),
                      _DetailRow(
                        label: l10n.title,
                        value: title.isNotEmpty ? title : '-',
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
                      if (documentPaths.isNotEmpty) ...[
                        const CommonDivider(paddingSize: Spacing.none),
                        Text(
                          l10n.uploadedDocuments,
                          style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                        ),
                        CommonCard(
                          padding: PaddingValue.normal,
                          color: context.colorScheme.surfaceContainer,
                          border: Border.all(color: context.colorScheme.onPrimaryContainer),
                          child: BuildFileGrid(
                            selectImageList: documentPaths,
                            showUploadFileButton: false,
                            showRemoveImageButton: false,
                            onRemoveFile: (_) {},
                            onAddMoreDocuments: () {},
                            onDocumentTap: (filePath) => Navigator.of(context, rootNavigator: true).push<void>(
                              MaterialPageRoute(builder: (_) => DocumentView(filePath: filePath)),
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
