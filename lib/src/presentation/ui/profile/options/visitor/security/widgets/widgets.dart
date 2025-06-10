import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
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
        if (icon != null) Icon(icon, size: 16, color: color) else if (iconWidget != null) iconWidget,
        const Gap(Spacing.small),
        Expanded(child: Text(text, style: TextStyle(color: textColor))),
      ],
    ),
  );
}

class SliverVisitorList extends StatelessWidget {
  const SliverVisitorList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class VisitorItemView extends StatelessWidget {
  const VisitorItemView({super.key, required this.data, required this.onTapEdit, required this.onTapDelete});

  final VisitorData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final purpose = VisitOfPurpose.values.firstWhereOrNull((element) => element.type == data.purpose)?.value ?? '';
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
          child: CommonCard(
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.normal,
                    end: Spacing.normal,
                    top: Spacing.normal,
                    bottom: Spacing.normal,
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CircleAvatar(
                        radius: 30,
                        backgroundColor: colorScheme.primary,
                        child: SvgImageFromAsset.square(SvgIcons.visitor, size: 24, color: colorScheme.surface),
                      ),
                      const SizedBox(width: Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(child: Text(data.name ?? '', style: context.textTheme.titleMedium)),
                                const Gap(Spacing.xSmall),
                              ],
                            ),
                            CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                            VisitorRow(title: 'Mobile: ', subTitle: data.mobile ?? ''),
                            VisitorRow(title: 'Check-in: ', subTitle: data.checkIn?.toLocalString('yyyy-MM-dd') ?? ''),
                            if (data.checkOut != null)
                              VisitorRow(
                                title: 'Check-out: ',
                                subTitle: data.checkOut?.toLocalString('yyyy-MM-dd') ?? '',
                              ),
                            VisitorRow(title: 'Vehicle no: ', subTitle: data.vehicleNo ?? ''),
                            VisitorRow(title: 'Purpose of visit: ', subTitle: purpose),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              mainAxisSize: MainAxisSize.max,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: Text(
                                    'Notes:',
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color: context.colorScheme.outline.applyOpacity(0.5),
                                    ),
                                  ),
                                ),
                                Expanded(
                                  child: Align(
                                    alignment: Alignment.centerRight,
                                    child: ReadMoreText(
                                      isExpandable: true,
                                      data.notes ?? '',
                                      trimMode: TrimMode.Line,
                                      trimLines: 2,
                                      trimCollapsedText: AppLocalizations.of(context).readMore,
                                      trimExpandedText: AppLocalizations.of(context).readLess,
                                      style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                      lessStyle: context.textTheme.bodyMedium?.copyWith(
                                        color: context.colorScheme.primary,
                                      ),
                                      moreStyle: context.textTheme.bodyMedium?.copyWith(
                                        color: context.colorScheme.primary,
                                      ),
                                    ),
                                  ),
                                ),
                                const Gap(Spacing.xSmall),
                              ],
                            ),
                            // VisitorRow(title: 'Notes: ', subTitle: data.notes ?? '', isReadMore: true),
                          ],
                        ),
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
                        child: Text(
                          AppLocalizations.of(context).edit,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                        ),
                      ),
                    ),
                    const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onTapDelete,

                        child: Text(
                          AppLocalizations.of(context).delete,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                        ),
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

class VisitorItemShimmer extends StatelessWidget {
  const VisitorItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsets.all(Spacing.normal),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(child: TextShimmer(width: 120)),
                              Gap(Spacing.small),
                              TextShimmer(width: 60),
                            ],
                          ),
                          CommonDivider(paddingSize: Spacing.xSmall),
                          TextShimmer(width: 140),
                          TextShimmer(width: 180),
                          TextShimmer(width: 160),
                          TextShimmer(width: 100),
                          TextShimmer(width: 170),
                          TextShimmer(width: 80),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                ],
              ),
            ],
          ),
        ),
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
  final String? subTitle;
  final String? readMoreSubTitle;

  // final bool isReadMore;
  final int? flex;

  const VisitorRow({
    super.key,
    required this.title,
    this.subTitle,
    // this.isReadMore = false,
    this.flex,
    this.readMoreSubTitle,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.max,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Text(
            title,
            style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.outline.applyOpacity(0.5)),
          ),
        ),
        // if (isReadMore) ...[
        //   Expanded(
        //     flex: flex ?? 0,
        //     child: ReadMoreText(
        //       readMoreSubTitle ?? '',
        //       trimMode: TrimMode.Line,
        //       trimLines: 2,
        //       trimCollapsedText: AppLocalizations.of(context).readMore,
        //       trimExpandedText: AppLocalizations.of(context).readLess,
        //       style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
        //       lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
        //       moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
        //     ),
        //   ),
        // ] else ...[
        Expanded(flex: flex ?? 0, child: Text(subTitle ?? '')),
        // ],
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
        description: localizations.deleteMarkOrNote,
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
