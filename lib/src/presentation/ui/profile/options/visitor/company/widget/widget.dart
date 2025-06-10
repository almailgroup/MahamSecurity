import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';

class CompanyVisitorItemView extends StatelessWidget {
  const CompanyVisitorItemView({super.key, required this.data, required this.onTapEdit, required this.onTapDelete});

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
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Gap(Spacing.xSmall),

                /// Visitor
                Padding(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.normal,
                    end: Spacing.normal,
                    top: Spacing.normal,
                    bottom: Spacing.medium,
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
                            Text(data.name ?? '', style: context.textTheme.titleMedium),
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
                                  child: ReadMoreText(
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

                /// Guard
                CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                ExpansionTile(
                  minTileHeight: 25,
                  title: const Text('Guard'),
                  tilePadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                  childrenPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                  children: [
                    VisitorRow(title: 'Name: ', subTitle: data.guard?.name ?? ''),
                    VisitorRow(title: 'Email: ', subTitle: data.guard?.email ?? ''),
                    VisitorRow(title: 'Mobile: ', subTitle: data.guard?.mobile ?? ''),
                    const Gap(Spacing.small),
                  ],
                ),

                /// Site
                CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                ExpansionTile(
                  minTileHeight: 25,
                  title: const Text('Site'),
                  tilePadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                  childrenPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                  children: [
                    VisitorRow(title: 'Name: ', subTitle: data.site?.name ?? ''),
                    VisitorRow(title: 'Email: ', subTitle: data.site?.email ?? ''),
                    VisitorRow(title: 'Mobile: ', subTitle: data.site?.mobile ?? ''),
                    const Gap(Spacing.small),
                  ],
                ),

                /// Delete Button
                CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                Row(
                  children: [
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.red)),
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

class CompanyVisitorItemShimmer extends StatelessWidget {
  const CompanyVisitorItemShimmer({super.key});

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
                          Row(children: [Expanded(child: TextShimmer(width: 120))]),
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
              Padding(
                padding: EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Center(child: TextShimmer(width: 100)),
                    SizedBox(height: 40),
                    Center(child: TextShimmer(width: 20)),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Center(child: TextShimmer(width: 100)),
                    SizedBox(height: 40),
                    Center(child: TextShimmer(width: 20)),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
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
