import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

Widget iconTextRow({required IconData icon, required String text, required Color color, required Color textColor}) {
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: color),
        const Gap(Spacing.small),
        Expanded(
          child: Text(text, style: TextStyle(color: textColor)),
        ),
      ],
    ),
  );
}

class SliverHolidayList extends StatelessWidget {
  const SliverHolidayList({super.key, required this.itemCount, required this.itemBuilder});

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

class HolidayItemView extends StatelessWidget {
  const HolidayItemView({super.key, required this.data, required this.onTapDelete, this.showDeleteButton = true});

  final HolidayResponseData data;
  final VoidCallback onTapDelete;
  final bool showDeleteButton;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final timeZone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final month = data.date != null
        ? DateFormat.MMM().format(data.date?.toCompanyTimeZone(timeZone) ?? DateTime.now())
        : '';
    final day = data.date != null
        ? DateFormat.EEEE().format(data.date?.toCompanyTimeZone(timeZone) ?? DateTime.now())
        : '';
    final dayNum = data.date != null ? data.date?.toCompanyTimeZone(timeZone).day.toString() : '';

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
          child: CommonCard(
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        width: 60,
                        height: 70,
                        decoration: BoxDecoration(
                          border: Border.all(color: colorScheme.primary),
                          borderRadius: BorderRadius.circular(9),
                        ),
                        child: Column(
                          children: [
                            Container(
                              decoration: BoxDecoration(
                                borderRadius: const BorderRadius.only(
                                  topLeft: Radius.circular(8),
                                  topRight: Radius.circular(8),
                                ),
                                color: colorScheme.primary,
                              ),
                              width: context.width,
                              child: Center(
                                child: Text(
                                  month,
                                  style: context.textTheme.bodyLarge?.copyWith(color: colorScheme.onPrimary),
                                ),
                              ),
                            ),
                            const Gap(Spacing.xSmall),
                            Expanded(
                              child: Center(child: Text(dayNum ?? '', style: context.textTheme.titleLarge)),
                            ),
                          ],
                        ),
                      ),
                      const Gap(Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.start,
                          children: [
                            Text(data.title ?? '', style: context.textTheme.labelLarge),
                            iconTextRow(
                              icon: Icons.date_range_outlined,
                              text: data.date?.convertUtcToZone(timeZone) ?? '',
                              color: colorScheme.onPrimaryContainer,
                              textColor: colorScheme.onSurface,
                            ),
                            iconTextRow(
                              icon: Icons.date_range_outlined,
                              text: day,
                              color: colorScheme.onPrimaryContainer,
                              textColor: colorScheme.onSurface,
                            ),
                          ],
                        ),
                      ),
                      if (showDeleteButton) ...[
                        const Gap(Spacing.xSmall),
                        IconButton(
                          onPressed: onTapDelete,
                          icon: SvgImageFromAsset(SvgIcons.icnDelete, height: 28, width: 28, color: colorScheme.error),
                        ),
                      ],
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

class HolidayItemShimmer extends StatelessWidget {
  const HolidayItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                // Date Box shimmer
                Container(
                  width: 60,
                  height: 70,
                  decoration: BoxDecoration(
                    border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.2)),
                    borderRadius: BorderRadius.circular(9),
                  ),
                  child: Column(
                    children: [
                      Container(
                        height: 24,
                        width: double.infinity,
                        decoration: BoxDecoration(
                          color: context.colorScheme.onPrimaryContainer.applyOpacity(0.2),
                          borderRadius: const BorderRadius.only(
                            topLeft: Radius.circular(8),
                            topRight: Radius.circular(8),
                          ),
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Expanded(child: Center(child: TextShimmer(width: 20))),
                    ],
                  ),
                ),
                const Gap(Spacing.normal),

                // Title and date texts
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      TextShimmer(width: 120),
                      Gap(Spacing.xSmall),
                      TextShimmer(width: 100),
                      Gap(Spacing.xSmall),
                      TextShimmer(width: 80),
                    ],
                  ),
                ),

                const Gap(Spacing.normal),

                // Delete icon shimmer
                const IconShimmer(size: 28),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

Future<void> onDeleteHoliday(BuildContext context, {required VoidCallback onTap}) async {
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
