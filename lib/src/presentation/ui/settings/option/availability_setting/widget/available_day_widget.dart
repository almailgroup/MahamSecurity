import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/availability_day_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/custom_switch.dart' show CustomSwitch;
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/availability_setting/logic/availability_setting_bloc.dart';

class AvailableDaysListView extends StatelessWidget {
  const AvailableDaysListView({
    super.key,
    required this.days,
    required this.dayIndex,
    required this.textTheme,
    required this.colorScheme,
    required this.l10n,
  });

  final AvailabilityDayModel days;
  final int dayIndex;
  final TextTheme textTheme;
  final ColorScheme colorScheme;
  final AppLocalizations l10n;

  @override
  Widget build(BuildContext context) {
    return Container(
      alignment: Alignment.center,
      padding: const EdgeInsets.all(Spacing.xMedium),
      decoration: BoxDecoration(
        color: colorScheme.onPrimary.applyOpacity(0.2),
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            blurRadius: 2,
            blurStyle: BlurStyle.outer,
            color: colorScheme.onTertiary.applyOpacity(0.2),
            offset: const Offset(0, -0.4),
            spreadRadius: -2,
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          CircleAvatar(
            radius: 24,
            backgroundColor: days.color,
            child: Text(
              days.short,
              style: textTheme.titleMedium?.copyWith(color: colorScheme.onPrimary),
              textAlign: TextAlign.center,
            ),
          ),
          const Gap(Spacing.normal),
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(days.name, style: textTheme.titleMedium?.copyWith(color: colorScheme.onSurface)),
              Text(days.available ? l10n.available : l10n.notAvailable, style: textTheme.bodyMedium),
            ],
          ),
          const Expanded(child: SizedBox()),
          CustomSwitch(
            thumbColor: days.available ? colorScheme.onPrimary : colorScheme.primary.applyOpacity(0.4),
            activeTrackColor: colorScheme.primary,
            inactiveTrackColor: AppColors.offWhiteColor,
            onChanged: (val) => context.read<AvailabilitySettingBloc>().add(
              ToggleDayAvailability(dayIndex: dayIndex, isAvailable: val),
            ),

            value: days.available,
          ),
        ],
      ),
    );
  }
}

class AvailableDayBottomView extends StatelessWidget {
  const AvailableDayBottomView({
    super.key,
    required this.daysAvailable,
    required this.onTapSaveAvailableDay,
    required this.textTheme,
    required this.l10n,
    required this.colorScheme,
  });

  final ColorScheme colorScheme;
  final int daysAvailable;
  final VoidCallback onTapSaveAvailableDay;
  final TextTheme textTheme;
  final AppLocalizations l10n;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 24, right: 24, bottom: 12),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.end,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(
            '$daysAvailable ${AppLocalizations.of(context).daysSelected} • ${7 - daysAvailable.localized(context).toInt()} ${AppLocalizations.of(context).daysOff}',
            style: textTheme.titleMedium,
          ),
          const Gap(Spacing.xMedium),
          DotsIndicator(availableCount: daysAvailable, colorScheme: colorScheme),
          const Gap(Spacing.medium),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              style: const ButtonStyle(maximumSize: WidgetStatePropertyAll(LayoutConstants.maximumButtonSize)),
              onPressed: onTapSaveAvailableDay,
              child: Text(l10n.saveAvailability, style: textTheme.titleLarge?.copyWith(color: colorScheme.onPrimary)),
            ),
          ),
        ],
      ),
    );
  }
}

class DotsIndicator extends StatelessWidget {
  final int availableCount;

  const DotsIndicator({super.key, required this.availableCount, required this.colorScheme});

  final ColorScheme colorScheme;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: List.generate(7, (index) {
        final isAvailable = index < availableCount;
        return Container(
          margin: const EdgeInsets.symmetric(horizontal: Spacing.xSmall),
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: isAvailable ? colorScheme.primary : AppColors.offWhiteColor,
          ),
        );
      }),
    );
  }
}

class AvailableDayShimmer extends StatelessWidget {
  const AvailableDayShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const Padding(
          padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
          child: CommonCard(
            child: Column(
              mainAxisSize: MainAxisSize.min,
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
                            TextShimmer(width: 80),
                          ],
                        ),
                      ),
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

class TopViewAvailableDay extends StatelessWidget {
  const TopViewAvailableDay({
    super.key,
    required this.totalCurrentDayAvailable,
    required this.textTheme,
    required this.l10n,
  });

  final int totalCurrentDayAvailable;
  final TextTheme textTheme;
  final AppLocalizations l10n;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l10n.weeklySchedule, style: textTheme.headlineMedium),
              Text(l10n.manageYourWeeklySchedule, style: textTheme.bodyLarge),
            ],
          ),
        ),

        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(30), color: AppColors.lightBlueColor),

          child: Text(
            '$totalCurrentDayAvailable/7 ${AppLocalizations.of(context).days}',
            style: textTheme.bodyMedium?.copyWith(color: AppColors.lightDarkBlueColor, letterSpacing: 1.0),
          ),
        ),
      ],
    );
  }
}
