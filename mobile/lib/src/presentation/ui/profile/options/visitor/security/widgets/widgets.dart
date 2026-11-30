import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';

Widget iconTextRow({
  IconData? icon,
  Widget? iconWidget,
  required String text,
  required Color color,
  required Color textColor,
}) {
  assert(icon != null || iconWidget != null, 'Either icon or iconWidget must be provided');
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        if (icon != null) Icon(icon, size: 16, color: color) else ?iconWidget,
        const Gap(Spacing.small),
        Expanded(
          child: Text(text, style: TextStyle(color: textColor)),
        ),
      ],
    ),
  );
}

class VisitorItemView extends StatelessWidget {
  const VisitorItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapDetail,
    this.showDeleteButton = true,
    this.showEditButton = true,
  });

  final VisitorData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  final VoidCallback onTapDetail;
  final bool showDeleteButton;
  final bool showEditButton;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final ThemeData(:colorScheme) = context.theme;
    final purpose = VisitOfPurpose.values.firstWhereOrNull((e) => e.type == data.purpose)?.value ?? '';
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final isCheckedIn = data.checkOut == null;

    // Contact: prefer mobile, fall back to email
    final String? contactValue = !data.mobile.isNullOrEmpty
        ? data.mobile
        : !data.email.isNullOrEmpty
            ? data.email
            : null;
    final bool isMobile = !data.mobile.isNullOrEmpty;

    return Center(
      child: CommonCard(
        child: InkWell(
          onTap: onTapDetail,
          borderRadius: ShapeBorderRadius.medium,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: PaddingValue.medium,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // ── Header: Name + Document thumb + Status ──────────────
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(Spacing.small),
                          decoration: BoxDecoration(
                            color: colorScheme.primary.withValues(alpha: 0.1),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            Icons.person_outline_rounded,
                            color: colorScheme.onPrimaryContainer,
                            size: 20,
                          ),
                        ),
                        const Gap(Spacing.normal),
                        Expanded(
                          child: Text(
                            data.name ?? '',
                            style: context.textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),

                        // Status badge
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: Spacing.normal,
                            vertical: Spacing.xSmall,
                          ),
                          decoration: BoxDecoration(
                            color: isCheckedIn
                                ? const Color(0xFFE2FBE7)
                                : const Color(0xFFF2F4F7),
                            borderRadius: ShapeBorderRadius.small,
                          ),
                          child: Text(
                            isCheckedIn ? l10n.checkin.toUpperCase() : l10n.checkout.toUpperCase(),
                            style: context.textTheme.labelSmall?.copyWith(
                              color: isCheckedIn
                                  ? const Color(0xFF0F973D)
                                  : const Color(0xFF475467),
                              fontWeight: FontWeight.bold,
                              letterSpacing: 0.5,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const Gap(Spacing.medium),

                    // ── Contact: Mobile or Email ────────────────────────────
                    if (contactValue != null) ...[
                      _buildInfoRow(
                        context,
                        icon: isMobile
                            ? Icons.phone_android_rounded
                            : Icons.email_outlined,
                        label: isMobile ? l10n.mobile : l10n.emailLabel,
                        value: contactValue,
                      ),
                      const Gap(Spacing.small),
                    ],

                    // ── Check-in ────────────────────────────────────────────
                    _buildInfoRow(
                      context,
                      icon: Icons.login_rounded,
                      label: l10n.checkin,
                      value: data.checkIn
                              ?.toCompanyTimeZone(timezone)
                              .dateFormat('yyyy-MM-dd hh:mm a') ??
                          '',
                    ),

                    // ── Check-out ───────────────────────────────────────────
                    if (!isCheckedIn) ...[
                      const Gap(Spacing.small),
                      _buildInfoRow(
                        context,
                        icon: Icons.logout_rounded,
                        label: l10n.checkout,
                        value: data.checkOut
                                ?.toCompanyTimeZone(timezone)
                                .dateFormat('yyyy-MM-dd hh:mm a') ??
                            '',
                      ),
                    ],

                    // ── Vehicle ─────────────────────────────────────────────
                    if (!data.vehicleNo.isNullOrEmpty) ...[
                      const Gap(Spacing.small),
                      _buildInfoRow(
                        context,
                        icon: Icons.directions_car_filled_rounded,
                        label: l10n.vehicleNo,
                        value: data.vehicleNo!,
                      ),
                    ],

                    // ── Purpose ─────────────────────────────────────────────
                    const Gap(Spacing.small),
                    _buildInfoRow(
                      context,
                      icon: Icons.label_important_outline_rounded,
                      label: l10n.purpose,
                      value: purpose,
                    ),
                    if (!data.reason.isNullOrEmpty) ...[
                      const Gap(Spacing.small),
                      _buildInfoRow(
                        context,
                        icon: Icons.info_outline_rounded,
                        label: l10n.reason,
                        value: data.reason!,
                      ),
                    ],
                  ],
                ),
              ),
              // ── Actions ─────────────────────────────────────────────────
              if (showEditButton || showDeleteButton) ...[
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    if (showEditButton)
                      Expanded(
                        child: TextButton.icon(
                          style: const ButtonStyle(
                            overlayColor: WidgetStatePropertyAll(Colors.transparent),
                            padding: WidgetStatePropertyAll(
                              EdgeInsets.symmetric(vertical: Spacing.normal),
                            ),
                          ),
                          onPressed: onTapEdit,
                          icon: Icon(Icons.edit_rounded, size: 16, color: colorScheme.onSurfaceVariant),
                          label: Text(
                            l10n.edit,
                            style: context.textTheme.bodyMedium?.copyWith(
                              color: colorScheme.onSurfaceVariant,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                    if (showEditButton && showDeleteButton) const CommonVerticalDivider(),
                    if (showDeleteButton)
                      Expanded(
                        child: TextButton.icon(
                          style: const ButtonStyle(
                            overlayColor: WidgetStatePropertyAll(Colors.transparent),
                            padding: WidgetStatePropertyAll(
                              EdgeInsets.symmetric(vertical: Spacing.normal),
                            ),
                          ),
                          onPressed: onTapDelete,
                          icon: Icon(Icons.delete_outline_rounded, size: 16, color: colorScheme.error),
                          label: Text(
                            l10n.delete,
                            style: context.textTheme.bodyMedium?.copyWith(
                              color: colorScheme.error,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildInfoRow(
    BuildContext context, {
    required IconData icon,
    required String label,
    required String value,
  }) {
    final colorScheme = context.colorScheme;
    return Row(
      children: [
        Icon(icon, size: 16, color: colorScheme.onSurfaceVariant),
        const Gap(Spacing.small),
        Text(
          '$label: ',
          style: context.textTheme.bodyMedium?.copyWith(
            color: colorScheme.onSurfaceVariant,
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: context.textTheme.bodyMedium?.copyWith(
              fontWeight: FontWeight.w500,
              color: colorScheme.onPrimaryContainer,
            ),
            textAlign: TextAlign.end,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}



class VisitorItemShimmer extends StatelessWidget {
  const VisitorItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const Center(
      child: CommonCard(
        child: Column(
          children: [
            Padding(
              padding: PaddingValue.medium,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Icon + Name + Badge
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          IconShimmer(),
                          Gap(Spacing.normal),
                          TextShimmer(width: 120),
                        ],
                      ),
                      TextShimmer(width: 70),
                    ],
                  ),
                  Gap(Spacing.medium),

                  // Shimmer Rows
                  _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 100),
                  Gap(Spacing.small),
                  _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 120),
                  Gap(Spacing.small),
                  _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 120),
                  Gap(Spacing.small),
                  _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 100),
                ],
              ),
            ),

            CommonDivider(paddingSize: Spacing.none),

            // Action buttons
            Row(
              children: [
                Expanded(child: Center(child: TextShimmer(width: 60))),
                CommonVerticalDivider(),
                Expanded(child: Center(child: TextShimmer(width: 60))),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ShimmerVisitorRow extends StatelessWidget {
  final double titleWidth;
  final double subtitleWidth;

  const _ShimmerVisitorRow({required this.titleWidth, required this.subtitleWidth});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Flexible(child: TextShimmer(width: titleWidth)),
          const Gap(Spacing.small),
          Expanded(flex: 2, child: TextShimmer(width: subtitleWidth)),
        ],
      ),
    );
  }
}

class VisitorSiteList extends StatelessWidget {
  const VisitorSiteList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class VisitorRow extends StatelessWidget {
  final String title;
  final String subTitle;
  final int? flex;

  const VisitorRow({super.key, required this.title, required this.subTitle, this.flex});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Flexible(
          child: Text(
            title,
            style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onPrimaryContainer),
          ),
        ),
        const Gap(Spacing.small),
        Expanded(flex: 2, child: Text(subTitle)),
      ],
    );
  }
}

Future<void> onDeleteSite(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}
