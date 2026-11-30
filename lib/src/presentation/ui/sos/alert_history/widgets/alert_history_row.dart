import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/sos/alert_history/logic/alert_history_bloc.dart';
import 'package:security_saas/src/utils/enum.dart';

class AlertHistoryRow extends StatelessWidget {
  const AlertHistoryRow({super.key, required this.item});

  final SosHistoryResponse item;

  @override
  Widget build(BuildContext context) {
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final timezone = commonRepo.getCompanyTimeZone();
    final lang = commonRepo.getLanguageCode() ?? 'en';
    final userData = DependencyHelper.instance<LocalStorageService>().userData;

    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == item.sender?.userType);

    final title = (item.sender != null) ? item.sender!.name : l10n.someone;
    final message = (item.message != null && item.message!.trim().isNotEmpty) ? item.message!.trim() : l10n.emergency;

    String? sentLabel;
    final dateTime = item.alertTime ?? item.createdAt;
    if (dateTime != null) {
      sentLabel = DateFormat('hh:mm a', lang).format(dateTime.toCompanyTimeZone(timezone));
    }

    String? alertLocation;
    if (item.address != null) {
      alertLocation = item.address?.fullAddress;
    } else if (item.location != null) {
      alertLocation =
          '${item.location?.coordinates.first.toStringAsFixed(5)}, ${item.location?.coordinates.last.toStringAsFixed(5)}';
    }

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () async {
        final id = item.id?.trim();
        if (id == null || id.isEmpty) {
          showErrorMessage(context: context, content: context.localizations.unknownErrorDescription);
          return;
        }
        await context.push('${context.currentPath}/alert-details', extra: id);
        if (context.mounted) {
          context.read<AlertHistoryBloc>().add(const SilentRefreshAlertHistory());
        }
      },
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsetsDirectional.only(
              start: Spacing.medium,
              end: Spacing.medium,
              top: Spacing.medium,
              bottom: Spacing.medium,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (item.sender?.id != userData?.id) ...[
                  LinkText(
                    textAlign: TextAlign.center,
                    spans: [
                      TextSpan(
                        text: title?.capitalize ?? '',
                        style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                      ),
                      if (userType != null) ...[
                        const TextSpan(text: ' '),
                        TextSpan(
                          text: (item.sender != null && item.sender!.guardTypeTitle.isNullOrEmpty)
                              ? '(${userType.getLocalizedValue()})'
                              : '(${userType.getLocalizedValue()} / ${item.sender!.guardTypeTitle})',
                          style: textTheme.bodySmall,
                        ),
                      ],
                    ],
                  ),
                  const Gap(Spacing.small),
                ],
                ReadMoreText(
                  '"$message"',
                  trimMode: TrimMode.line,
                  trimLines: 2,
                  trimCollapsedText: l10n.readMore,
                  trimExpandedText: l10n.readLess,
                  style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                  lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                  moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                ),
                if (alertLocation != null) ...[
                  const Gap(Spacing.small),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SvgIcon(SvgIcons.icnLocation, size: 16, color: colorScheme.onPrimaryContainer),
                      const Gap(Spacing.xSmall),
                      Expanded(
                        child: Text(
                          alertLocation,
                          style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant, height: 1.35),
                        ),
                      ),
                    ],
                  ),
                ],
                const Gap(Spacing.large),
                Row(
                  children: [
                    Expanded(
                      child: Row(
                        children: [
                          Icon(Icons.access_time_rounded, size: 18, color: colorScheme.onPrimaryContainer),
                          const Gap(Spacing.xSmall),
                          Text(
                            sentLabel ?? '',
                            style: textTheme.bodySmall?.copyWith(color: colorScheme.onPrimaryContainer),
                          ),
                        ],
                      ),
                    ),
                    SizedBox(
                      height: 20,
                      width: 20,
                      child: SvgImageFromAsset(
                        SvgIcons.icnArrowRight,
                        color: colorScheme.onPrimaryContainer,
                        height: 18,
                        fit: BoxFit.scaleDown,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
