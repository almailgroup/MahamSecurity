import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';

class GuardShiftItemView extends StatelessWidget {
  const GuardShiftItemView({super.key, required this.data});

  final GuardShiftData data;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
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
                        radius: 20,
                        backgroundColor: colorScheme.primary,
                        child: SvgImageFromAsset.square(SvgIcons.shift, size: 24, color: colorScheme.surface),
                      ),
                      const SizedBox(width: Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${data.shift?.shiftName ?? ''} Shift', style: context.textTheme.titleMedium),
                            CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                            VisitorRow(
                              title: 'Shift: ',
                              subTitle:
                                  '${convertTo12HourFormat(data.shift?.startTime ?? '')} to ${convertTo12HourFormat(data.shift?.endTime ?? '')}',
                            ),
                            VisitorRow(title: 'Name: ', subTitle: data.guard?.name ?? ''),
                            VisitorRow(title: 'Email: ', subTitle: data.guard?.email ?? ''),
                            VisitorRow(title: 'Mobile: ', subTitle: data.guard?.mobile ?? ''),
                            // Row(
                            //   children: [
                            //     Text(
                            //       '${convertTo12HourFormat(data.shift?.startTime ?? '')} to ${convertTo12HourFormat(data.shift?.endTime ?? '')}',
                            //     ),
                            //   ],
                            // ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

                /// Guard
                // CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                // ExpansionTile(
                //   minTileHeight: 25,
                //   title: const Text('Guard'),
                //   tilePadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                //   childrenPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                //   children: [
                //     VisitorRow(title: 'Name: ', subTitle: data.guard?.name ?? ''),
                //     VisitorRow(title: 'Email: ', subTitle: data.guard?.email ?? ''),
                //     VisitorRow(title: 'Mobile: ', subTitle: data.guard?.mobile ?? ''),
                //     const Gap(Spacing.small),
                //   ],
                // ),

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
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class GuardShiftItemShimmer extends StatelessWidget {
  const GuardShiftItemShimmer({super.key});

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
            ],
          ),
        ),
      ),
    );
  }
}
