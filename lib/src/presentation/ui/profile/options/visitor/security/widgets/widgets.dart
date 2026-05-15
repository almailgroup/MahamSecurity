import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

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
        if (icon != null) Icon(icon, size: 16, color: color) else if (iconWidget != null) iconWidget,
        const Gap(Spacing.small),
        Expanded(
          child: Text(text, style: TextStyle(color: textColor)),
        ),
      ],
    ),
  );
}

class VisitorItemView extends StatelessWidget {
  const VisitorItemView({super.key, required this.data, required this.onTapEdit, required this.onTapDelete});

  final VisitorData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final ThemeData(:colorScheme) = context.theme;
    final purpose = VisitOfPurpose.values.firstWhereOrNull((element) => element.type == data.purpose)?.value ?? '';
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    return Center(
      child: CommonCard(
        child: Column(
          children: [
            Padding(
              padding: PaddingValue.medium,
              child: Column(
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    spacing: Spacing.normal,
                    children: [
                      const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnVisitorLog),

                      /*CircleAvatar(
                        radius: 20,
                        backgroundColor: colorScheme.primary,
                        child: SvgImageFromAsset.square(
                          SvgIcons.icnVisitorLog,
                          size: 24,
                          color: colorScheme.surfaceContainerHighest,
                        ),
                      ),*/
                      Text(data.name ?? '', style: context.textTheme.titleMedium),
                    ],
                  ),
                  const Gap(Spacing.small),
                  VisitorRow(title: '${l10n.mobile}: ', subTitle: data.mobile ?? ''),
                  VisitorRow(
                    title: '${l10n.checkin}: ',
                    subTitle: data.checkIn?.toCompanyTimeZone(timezone).dateFormat('yyyy-MM-dd hh:mm a') ?? '',
                  ),
                  if (data.checkOut != null)
                    VisitorRow(
                      title: '${l10n.checkout}: ',
                      subTitle: data.checkOut?.toCompanyTimeZone(timezone).dateFormat('yyyy-MM-dd hh:mm a') ?? '',
                    ),
                  if (!data.vehicleNo.isNullOrEmpty)
                    VisitorRow(title: '${l10n.vehicleNo}: ', subTitle: data.vehicleNo ?? ''),
                  if (!data.civilId.isNullOrEmpty) VisitorRow(title: '${l10n.civilId}: ', subTitle: data.civilId ?? ''),
                  if (!data.passportNumber.isNullOrEmpty)
                    VisitorRow(title: '${l10n.passportNumber}: ', subTitle: data.passportNumber ?? ''),

                  VisitorRow(title: '${l10n.purpose}: ', subTitle: purpose),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    mainAxisSize: MainAxisSize.max,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Flexible(
                        child: Text(
                          '${l10n.notes}: ',
                          style: context.textTheme.bodyMedium?.copyWith(
                            color: context.colorScheme.outline.applyOpacity(0.5),
                          ),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Expanded(
                        flex: 2,
                        child: ReadMoreText(
                          isExpandable: true,
                          data.notes ?? '',
                          trimMode: TrimMode.Line,
                          trimLines: 2,
                          trimCollapsedText: l10n.readMore,
                          trimExpandedText: l10n.readLess,
                          style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                          lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                          moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const CommonDivider(paddingSize: Spacing.none),

            Row(
              children: [
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: onTapEdit,
                    child: Text(l10n.edit, style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary)),
                  ),
                ),
                SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: onTapDelete,

                    child: Text(l10n.delete, style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error)),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class VisitorItemShimmer extends StatelessWidget {
  const VisitorItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            children: [
              const Padding(
                padding: PaddingValue.medium,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Icon + Name
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        IconShimmer(),
                        Gap(Spacing.normal),
                        Expanded(child: TextShimmer(width: 140)),
                      ],
                    ),
                    Gap(Spacing.small),

                    // VisitorRow: Mobile
                    _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 140),

                    // VisitorRow: Check-in
                    _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 120),

                    // VisitorRow: Check-out
                    _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 120),

                    // VisitorRow: Vehicle No
                    _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 100),

                    // VisitorRow: Purpose
                    _ShimmerVisitorRow(titleWidth: 60, subtitleWidth: 100),

                    // Notes
                    Gap(Spacing.small),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Flexible(child: TextShimmer(width: 80)), // Notes:
                        Gap(Spacing.small),
                        Expanded(
                          flex: 2,
                          child: Column(
                            children: [
                              TextShimmer(width: double.infinity),
                              Gap(Spacing.xSmall),
                              TextShimmer(width: double.infinity),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              const CommonDivider(paddingSize: Spacing.none),

              // Action buttons
              Row(
                children: [
                  const Expanded(child: Center(child: TextShimmer(width: 60))),
                  SizedBox(height: 48, child: VerticalDivider(color: scheme.outline.applyOpacity(0.1))),
                  const Expanded(child: Center(child: TextShimmer(width: 60))),
                ],
              ),
            ],
          ),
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
            style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.outline.applyOpacity(0.5)),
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
