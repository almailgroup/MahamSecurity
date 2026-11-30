import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/services/network/request/send_notification_request.dart';
import 'package:security_saas/src/data/services/network/response/send_notification_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_state.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

String formatSendNotificationDateTime(BuildContext context, DateTime? value) {
  if (value == null) return '-';
  final commonRepository = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepository.getCompanyTimeZone();
  return value.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
}

String sendNotificationTargetLabel(AppLocalizations l10n, String? targetType) {
  if (targetType == SendTargetType.siteManagement.value || targetType == 'site') return l10n.sitesManagement;
  if (targetType == SendTargetType.siteSupervisor.value) return l10n.siteSupervisor;
  if (targetType == SendTargetType.guard.value) return l10n.employee;
  return l10n.companyLabel;
}

Future<void> onResendNotificationConfirmation(
  BuildContext context, {
  required VoidCallback onTap,
}) async {
  final l10n = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return CustomAlertDialog(
        icon: Container(
          padding: const EdgeInsets.all(Spacing.small),
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: dialogContext.colorScheme.primary.applyOpacity(0.5), width: 3),
          ),
          child: Icon(Icons.help_outline, size: 60, color: dialogContext.colorScheme.primary.applyOpacity(0.7)),
        ),
        title: l10n.resendNotificationConfirmationTitle,
        description: l10n.resendNotificationConfirmationDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => dialogContext.pop(),
                style: ElevatedButtonSecondaryStyle(dialogContext),
                child: Text(l10n.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  dialogContext.pop();
                  onTap();
                },
                style: ElevatedButtonPrimaryStyle(dialogContext),
                child: Text(l10n.okay),
              ),
            ),
          ],
        ),
      );
    },
  );
}

class SendNotificationListItemView extends StatelessWidget {
  const SendNotificationListItemView({
    super.key,
    required this.data,
    required this.index,
    this.onTap,
    this.onTapResend,
  });

  final SendNotificationData data;
  final int index;
  final VoidCallback? onTap;
  final VoidCallback? onTapResend;

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final languageCode = context
        .select<LocalizationBloc, Language>((value) => value.state.selectedLanguage)
        .languageCode;
    final title = data.resolvedTitle(languageCode);
    final description = data.resolvedDescription(languageCode);
    final targetLabel = sendNotificationTargetLabel(l10n, data.targetType);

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
                      title.isNotEmpty ? title : '-',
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
                  if (onTapResend != null) ...[
                    const Gap(Spacing.xSmall),
                    InkWell(
                      onTap: onTapResend,
                      borderRadius: ShapeBorderRadius.small,
                      child: Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: scheme.primary.applyOpacity(0.08),
                          borderRadius: ShapeBorderRadius.small,
                        ),
                        child: Icon(Icons.refresh_rounded, size: 16, color: scheme.onPrimaryContainer),
                      ),
                    ),
                  ],
                ],
              ),
              const Gap(Spacing.small),
              Text(
                description.isNotEmpty ? description : '-',
                style: textTheme.bodyMedium,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const Gap(Spacing.small),
              Text(
                '${l10n.sentAt}: ${formatSendNotificationDateTime(context, data.createdAt)}',
                style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SendNotificationListItemShimmer extends StatelessWidget {
  const SendNotificationListItemShimmer({super.key});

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

class SliverSendNotificationList extends StatelessWidget {
  const SliverSendNotificationList({super.key, required this.itemCount, required this.itemBuilder});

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
