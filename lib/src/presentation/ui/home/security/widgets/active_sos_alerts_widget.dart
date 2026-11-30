import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/active_sos_alerts_cubit.dart';
import 'package:security_saas/src/utils/enum.dart';

class ActiveSosAlertsWidget extends StatelessWidget {
  const ActiveSosAlertsWidget({super.key, this.senderUserTypes});

  /// When set, only alerts sent by these roles are shown.
  final Set<UserType>? senderUserTypes;

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<ActiveSosAlertsCubit, ActiveSosAlertsState>(
      builder: (context, state) {
        final alerts = _visibleAlerts(state.alerts);
        if (alerts.isEmpty) {
          return const SizedBox.shrink();
        }

        final l10n = context.localizations;
        return AnimatedSize(
          duration: const Duration(milliseconds: 280),
          curve: Curves.easeOutCubic,
          alignment: Alignment.topCenter,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.warning_amber_rounded, color: context.colorScheme.error, size: 20),
                  const Gap(Spacing.xSmall),
                  Text(
                    '${l10n.active} ${l10n.sos}',
                    style: context.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ],
              ),
              const Gap(Spacing.normal),
              ...alerts.map(
                (alert) => Padding(
                  padding: const EdgeInsets.only(bottom: Spacing.medium),
                  child: _ActiveSosAlertCard(
                    key: ValueKey(alert.id),
                    alert: alert,
                    onTap: () => _openAlert(context, alert),
                  ),
                ),
              ),
              const Gap(Spacing.small),
            ],
          ),
        );
      },
    );
  }

  List<SosHistoryResponse> _visibleAlerts(List<SosHistoryResponse> alerts) {
    final allowed = senderUserTypes;
    if (allowed == null || allowed.isEmpty) return alerts;
    return alerts.where((alert) {
      final senderType = UserType.fromValue(alert.sender?.userType);
      return senderType != null && allowed.contains(senderType);
    }).toList();
  }

  Future<void> _openAlert(BuildContext context, SosHistoryResponse alert) async {
    final id = alert.id?.trim();
    if (id != null && id.isNotEmpty) {
      await context.push('${context.currentPath}/alert-details', extra: id);
      return;
    }

    if (!context.mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(Spacing.large),
            child: _ActiveSosAlertCardContent(alert: alert, onTap: null),
          ),
        );
      },
    );
  }
}

class _ActiveSosAlertCard extends StatelessWidget {
  const _ActiveSosAlertCard({super.key, required this.alert, required this.onTap});

  final SosHistoryResponse alert;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 280),
      curve: Curves.easeOutCubic,
      builder: (context, value, child) {
        return Opacity(
          opacity: value,
          child: Transform.translate(
            offset: Offset(0, (1 - value) * 8),
            child: child,
          ),
        );
      },
      child: _ActiveSosAlertCardContent(alert: alert, onTap: onTap),
    );
  }
}

class _ActiveSosAlertCardContent extends StatelessWidget {
  const _ActiveSosAlertCardContent({required this.alert, required this.onTap});

  final SosHistoryResponse alert;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final timezone = commonRepo.getCompanyTimeZone();
    final lang = commonRepo.getLanguageCode() ?? 'en';

    final sender = alert.sender;
    final employeeName = (sender?.name?.trim().isNotEmpty ?? false) ? sender!.name!.trim() : l10n.someone;
    final userType = UserType.values.firstWhereOrNull((element) => element.value == sender?.userType);
    final roleLabel = sender?.guardTypeTitle?.trim().isNotEmpty == true
        ? sender!.guardTypeTitle!.trim()
        : userType?.getLocalizedValue();
    final message = (alert.message?.trim().isNotEmpty ?? false) ? alert.message!.trim() : l10n.emergency;

    String? addressText;
    if (alert.address?.fullAddress?.trim().isNotEmpty ?? false) {
      addressText = alert.address!.fullAddress!.trim();
    }

    final createdAt = alert.createdAt ?? alert.alertTime;
    String? relativeTime;
    String? createdTime;
    if (createdAt != null) {
      createdTime = DateFormat('MMM dd, yyyy • hh:mm a', lang).format(createdAt.toCompanyTimeZone(timezone));
      relativeTime = createdAt.convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss').timeAgoLabel(timezone);
    }

    return Material(
      color: colorScheme.error.withValues(alpha: 0.06),
      elevation: 0,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Ink(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: colorScheme.error.withValues(alpha: 0.18)),
            boxShadow: [
              BoxShadow(
                color: colorScheme.error.withValues(alpha: 0.06),
                blurRadius: 10,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: Padding(
            padding: const EdgeInsets.all(Spacing.medium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _EmployeeAvatar(profileImage: sender?.profileImage, name: employeeName),
                    const Gap(Spacing.medium),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            employeeName.capitalize,
                            style: textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w700,
                              color: colorScheme.onSurface,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          if (roleLabel != null) ...[
                            const Gap(Spacing.xSmall),
                            Text(
                              roleLabel,
                              style: textTheme.bodySmall?.copyWith(
                                color: colorScheme.error.withValues(alpha: 0.72),
                                fontWeight: FontWeight.w500,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
                const Gap(Spacing.medium),
                Text(
                  '"$message"',
                  style: textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                    color: colorScheme.onSurface,
                    height: 1.4,
                  ),
                ),
                if (addressText != null) ...[
                  const Gap(Spacing.medium),
                  _InfoRow(icon: SvgIcons.icnLocation, text: addressText),
                ],
                if (createdTime != null) ...[
                  const Gap(Spacing.medium),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Expanded(
                        child: Row(
                          children: [
                            Icon(Icons.access_time_rounded, size: 16, color: colorScheme.onSurfaceVariant),
                            const Gap(Spacing.xSmall),
                            Flexible(
                              child: Text(
                                createdTime,
                                style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (relativeTime != null) ...[
                        const Gap(Spacing.small),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: colorScheme.error,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            relativeTime,
                            style: textTheme.labelSmall?.copyWith(
                              color: colorScheme.onError,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _EmployeeAvatar extends StatelessWidget {
  const _EmployeeAvatar({required this.profileImage, required this.name});

  final String? profileImage;
  final String name;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    if (profileImage?.trim().isNotEmpty ?? false) {
      return Container(
        height: 48,
        width: 48,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: colorScheme.error.withValues(alpha: 0.25)),
        ),
        child: ClipOval(
          child: NetworkImageBuilder(
            imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${profileImage!}',
            fit: BoxFit.cover,
            height: 48,
            width: 48,
            placeholderBuilder: (context) => const UserAvatar(),
          ),
        ),
      );
    }

    return CircleAvatar(
      radius: 24,
      backgroundColor: colorScheme.error.withValues(alpha: 0.12),
      child: Text(
        name.toDefaultProfile(),
        style: TextStyle(color: colorScheme.error, fontWeight: FontWeight.bold),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.icon, required this.text});

  final String icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SvgIcon(icon, size: 16, color: colorScheme.onSurfaceVariant),
        const Gap(Spacing.small),
        Expanded(
          child: Text(
            text,
            style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant, height: 1.4),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}
