import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class AttendanceItemShimmer extends StatelessWidget {
  const AttendanceItemShimmer({super.key});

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
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [Expanded(child: TextShimmer(width: 120)), Gap(Spacing.small), TextShimmer(width: 60)],
                    ),
                    Gap(Spacing.medium),
                    TextShimmer(width: 140),
                    TextShimmer(width: 180),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Padding(padding: EdgeInsets.all(Spacing.medium), child: TextShimmer(width: 100)),
                    ),
                  ),
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerRight,
                      child: Padding(padding: EdgeInsets.all(Spacing.medium), child: TextShimmer(width: 100)),
                    ),
                  ),
                ],
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(padding: EdgeInsets.symmetric(vertical: Spacing.medium), child: TextShimmer(width: 100)),
            ],
          ),
        ),
      ),
    );
  }
}

class SliverAttendanceList extends StatelessWidget {
  const SliverAttendanceList({super.key, required this.itemCount, required this.itemBuilder});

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

class AttendanceItemView extends StatelessWidget {
  final AttendanceResponse data;
  final VoidCallback viewInfoOnTap;

  const AttendanceItemView({super.key, required this.data, required this.viewInfoOnTap});

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
          child: CommonCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.normal,
                    end: Spacing.normal,
                    top: Spacing.normal,
                    bottom: Spacing.normal,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            data.date?.toLocalString('MMM, dd') ?? '',
                            style: textTheme.labelLarge?.copyWith(color: colorScheme.primary),
                          ),
                          const Gap(Spacing.small),
                          Container(
                            padding: const EdgeInsets.all(Spacing.small),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(5),
                              color: colorScheme.primary.applyOpacity(0.2),
                            ),
                            child: Text('WEEK OFF', style: textTheme.labelLarge?.copyWith(color: colorScheme.primary)),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      Text(data.guard?.name?.capitalize ?? '', style: textTheme.titleMedium),
                      Text(data.site?.name ?? ''),
                      /*const Gap(Spacing.small),
                      if (!data.attendances.isNullOrEmpty) ...[
                        Row(
                          children: [
                            Expanded(
                              child: Align(
                                alignment: Alignment.centerLeft,
                                child: Text('Check In', style: textTheme.titleMedium?.copyWith(fontSize: 14)),
                              ),
                            ),
                            Expanded(
                              child: Align(
                                alignment: Alignment.centerRight,
                                child: Text('Check Out', style: textTheme.titleMedium?.copyWith(fontSize: 14)),
                              ),
                            ),
                          ],
                        ),
                        const Gap(Spacing.small),
                        Column(
                          children: List.generate(data.attendances?.length ?? 0, (index) {
                            return Padding(
                              padding: const EdgeInsets.only(bottom: Spacing.small),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Align(
                                      alignment: Alignment.centerLeft,
                                      child: Row(
                                        children: [
                                          SvgImageFromAsset.square(
                                            SvgIcons.icnArrowDownLeft,
                                            size: 18,
                                            color: StatusColor.of(context).success,
                                          ),
                                          const Gap(Spacing.xSmall),
                                          Text(
                                            data.attendances?[index].checkIn?.toLocalString('hh:mm a') ?? 'MISSING',
                                            style: textTheme.labelMedium?.copyWith(
                                              color: StatusColor.of(context).success,
                                              fontWeight: FontWeight.w500,
                                              fontSize: 13,
                                            ),
                                          ),
                                          SizedBox(
                                            height: 35,
                                            width: 35,
                                            child: IconButton(
                                              onPressed: () {},
                                              icon: const SvgImageFromAsset(SvgIcons.icnInfo),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Align(
                                      alignment: Alignment.centerRight,
                                      child: Row(
                                        mainAxisAlignment: MainAxisAlignment.end,
                                        children: [
                                          SvgImageFromAsset.square(
                                            SvgIcons.icnArrowUpRight,
                                            size: 18,
                                            color: colorScheme.error,
                                          ),
                                          const Gap(Spacing.xSmall),
                                          Text(
                                            data.attendances?[index].checkOut?.toLocalString('hh:mm a') ?? 'MISSING',
                                            style: textTheme.labelMedium?.copyWith(
                                              color: colorScheme.error,
                                              fontWeight: FontWeight.w500,
                                              fontSize: 13,
                                            ),
                                          ),
                                          const Gap(Spacing.small),
                                          GestureDetector(
                                            onTap: () {},
                                            child: Container(
                                              height: 25,
                                              width: 25,
                                              decoration: BoxDecoration(
                                                shape: BoxShape.circle,
                                                color: colorScheme.primary.applyOpacity(0.2),
                                              ),
                                              child: Icon(Icons.edit, color: colorScheme.primary, size: 18),
                                            ),
                                          ),
                                          const Gap(Spacing.xSmall),
                                          GestureDetector(
                                            onTap: () {},
                                            child: Container(
                                              height: 25,
                                              width: 25,
                                              decoration: BoxDecoration(
                                                shape: BoxShape.circle,
                                                color: colorScheme.error.applyOpacity(0.2),
                                              ),
                                              child: Icon(Icons.delete, color: colorScheme.error, size: 18),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            );
                          }),
                        ),
                      ],*/
                    ],
                  ),
                ),
                const CommonDivider(paddingSize: Spacing.none),
                Padding(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.normal,
                    end: Spacing.normal,
                    top: Spacing.normal,
                    bottom: Spacing.normal,
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Align(
                          alignment: Alignment.centerLeft,
                          child: LinkText(
                            spans: [
                              TextSpan(
                                text: l10n.effectiveHours,
                                style: TextStyle(color: colorScheme.onPrimaryContainer),
                              ),
                              TextSpan(
                                text: ' ${formatHourMin(data.effectiveMinutes)}',
                                style: TextStyle(color: colorScheme.onSurface, fontWeight: FontWeight.bold),
                              ),
                            ],
                          ),
                        ),
                      ),
                      Expanded(
                        child: Align(
                          alignment: Alignment.centerRight,
                          child: LinkText(
                            spans: [
                              TextSpan(text: l10n.grossHours, style: TextStyle(color: colorScheme.onPrimaryContainer)),
                              TextSpan(
                                text: ' ${formatHourMin(data.grossMinutes)}',
                                style: TextStyle(color: colorScheme.onSurface, fontWeight: FontWeight.bold),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const CommonDivider(paddingSize: Spacing.none),
                TextButton(
                  style: ButtonStyle(
                    overlayColor: const WidgetStatePropertyAll(Colors.transparent),
                    fixedSize: WidgetStatePropertyAll(Size(context.width, 40)),
                  ),
                  onPressed: viewInfoOnTap,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        l10n.viewInfo,
                        style: context.textTheme.bodyMedium?.copyWith(color: StatusColor.of(context).success),
                      ),
                      const Gap(Spacing.small),
                      SvgImageFromAsset.square(SvgIcons.icnInfo, size: 20, color: StatusColor.of(context).success),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
