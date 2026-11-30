import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:html/parser.dart' as html_parser;
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/data/services/network/response/send_email_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_state.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

String plainTextFromHtml(String html) {
  if (html.trim().isEmpty) return '';
  try {
    return html_parser.parse(html).body?.text.trim() ?? html;
  } catch (_) {
    return html;
  }
}

String formatSendEmailDateTime(BuildContext context, DateTime? value) {
  if (value == null) return '-';
  final commonRepository = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepository.getCompanyTimeZone();
  return value.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
}

String sendEmailTargetLabel(AppLocalizations l10n, String? targetType) {
  if (targetType == SendTargetType.siteManagement.value || targetType == 'site') return l10n.sitesManagement;
  if (targetType == SendTargetType.siteSupervisor.value) return l10n.siteSupervisor;
  if (targetType == SendTargetType.guard.value || targetType == 'employee') return l10n.employee;
  return l10n.companyLabel;
}

class SendEmailListItemView extends StatelessWidget {
  const SendEmailListItemView({super.key, required this.data, required this.index, this.onTap});

  final SendEmailData data;
  final int index;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final languageCode =
        context.select<LocalizationBloc, Language>((value) => value.state.selectedLanguage).languageCode;
    final subject = data.resolvedSubject(languageCode);
    final description = data.resolvedDescription(languageCode);
    final targetLabel = sendEmailTargetLabel(l10n, data.targetType);

    return CommonCard(
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: PaddingValue.medium,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
                    decoration: BoxDecoration(
                      color: scheme.onSurface.applyOpacity(0.08),
                      borderRadius: BorderRadius.circular(Spacing.xSmall),
                    ),
                    child: Text(
                      '#$index',
                      style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                    ),
                  ),
                  const Gap(Spacing.small),
                  Expanded(
                    child: Text(
                      subject.isNotEmpty ? subject : '-',
                      style: textTheme.titleMedium?.copyWith(color: scheme.onSurface, fontWeight: FontWeight.w600),
                    ),
                  ),
                  const Gap(Spacing.small),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
                    decoration: BoxDecoration(
                      color: scheme.primary.applyOpacity(0.12),
                      borderRadius: BorderRadius.circular(Spacing.xSmall),
                      border: Border.all(color: scheme.primary),
                    ),
                    child: Text(
                      targetLabel,
                      style: textTheme.bodySmall?.copyWith(color: scheme.primary, fontWeight: FontWeight.w500),
                    ),
                  ),
                  const Gap(Spacing.small),
                  InkWell(
                    onTap: onTap,
                    borderRadius: ShapeBorderRadius.small,
                    child: Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: scheme.primary.applyOpacity(0.08),
                        borderRadius: ShapeBorderRadius.small,
                      ),
                      child: SvgImageFromAsset.square(SvgIcons.icnEye, size: 16, color: scheme.onPrimaryContainer),
                    ),
                  ),
                ],
              ),
              const Gap(Spacing.small),
              Text(
                description.isNotEmpty ? plainTextFromHtml(description) : '-',
                style: textTheme.bodyMedium,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const Gap(Spacing.small),
              if (data.attachments.isNotEmpty) ...[
                Row(
                  children: [
                    Icon(Icons.attach_file, size: 14, color: scheme.onSurface.applyOpacity(0.6)),
                    const Gap(Spacing.xSmall),
                    Text(
                      l10n.attachments(data.attachments.length),
                      style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                    ),
                  ],
                ),
                const Gap(Spacing.small),
              ],
              Text(
                '${l10n.sentAt}: ${formatSendEmailDateTime(context, data.createdAt)}',
                style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SendEmailListItemShimmer extends StatelessWidget {
  const SendEmailListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: colorScheme.surfaceContainerHighest,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.3)),
      ),
      child: const Padding(
        padding: PaddingValue.large,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            TextShimmer(width: 160),
            Gap(Spacing.medium),
            TextShimmer(width: double.infinity),
            Gap(Spacing.small),
            TextShimmer(width: 120),
          ],
        ),
      ),
    );
  }
}

class SliverSendEmailList extends StatelessWidget {
  const SliverSendEmailList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

Future<Map<String, dynamic>?> showSendEmailFilterDialog({
  required BuildContext context,
  SendTargetType? selectedTargetType,
  DateTime? selectedFromDate,
  DateTime? selectedToDate,
  VoidCallback? onClearFilter,
}) async {
  final l10n = AppLocalizations.of(context);
  final targetItems = [
    l10n.all,
    l10n.companyLabel,
    l10n.sitesManagement,
    l10n.siteSupervisor,
    l10n.employee,
  ];

  SendTargetType? tempTargetType = selectedTargetType;
  DateTime? tempFromDate = selectedFromDate;
  DateTime? tempToDate = selectedToDate;

  final fromDateController = TextEditingController(text: selectedFromDate != null ? CommonDateFilterField.formatDate(selectedFromDate) : '');
  final toDateController = TextEditingController(text: selectedToDate != null ? CommonDateFilterField.formatDate(selectedToDate) : '');

  return showModalBottomSheet<Map<String, dynamic>?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.sendEmail,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'targetType': tempTargetType,
                'fromDate': tempFromDate,
                'toDate': tempToDate,
              });
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.visibleTo,
                  child: CustomDropDown<String>(
                    items: targetItems,
                    value: tempTargetType == null ? l10n.all : sendEmailTargetLabel(l10n, tempTargetType!.value),
                    onChanged: (value) {
                      setState(() {
                        if (value == l10n.all) {
                          tempTargetType = null;
                        } else if (value == l10n.companyLabel) {
                          tempTargetType = SendTargetType.company;
                        } else if (value == l10n.sitesManagement) {
                          tempTargetType = SendTargetType.siteManagement;
                        } else if (value == l10n.siteSupervisor) {
                          tempTargetType = SendTargetType.siteSupervisor;
                        } else if (value == l10n.employee) {
                          tempTargetType = SendTargetType.guard;
                        }
                      });
                    },
                    hintText: l10n.visibleTo,
                  ),
                ),
                CommonDateRangeRow(
                  fromDateController: fromDateController,
                  toDateController: toDateController,
                  onFromDateChanged: (date) {
                    tempFromDate = CommonDateFilterField.parseDate(date);
                  },
                  onToDateChanged: (date) {
                    tempToDate = CommonDateFilterField.parseDate(date);
                  },
                ),
              ],
            ),
          );
        },
      );
    },
  );
}
