import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/widget.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class GuardShiftItemView extends StatelessWidget {
  const GuardShiftItemView({super.key, required this.data, required this.onTapViewInfo});

  final GuardShiftData data;
  final VoidCallback onTapViewInfo;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final l10n = context.localizations;
    double commonWidth = 70;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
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
                    const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnShift),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${data.shift?.shiftName ?? ''} ${l10n.shift}', style: context.textTheme.labelLarge),
                          CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                          ShiftRow(
                            title: '${l10n.shift}: ',
                            subTitle:
                                '${convertTo12HourFormat(data.shift?.startTime ?? '')} to ${convertTo12HourFormat(data.shift?.endTime ?? '')}',
                            titleWidth: commonWidth,
                          ),
                          ShiftRow(title: '${l10n.name}: ', subTitle: data.site?.name ?? '', titleWidth: commonWidth),
                          ShiftRow(title: '${l10n.email}: ', subTitle: data.site?.email ?? '', titleWidth: commonWidth),
                          ShiftRow(
                            title: '${l10n.mobile} ',
                            subTitle: data.site?.mobile ?? '',
                            titleWidth: commonWidth,
                          ),
                          ShiftRow(
                            title: '${l10n.fromDate}: ',
                            subTitle: data.fromDate?.convertUtcToZone(timezone) ?? '',
                            titleWidth: commonWidth,
                          ),
                          ShiftRow(
                            title: '${l10n.toDate}: ',
                            subTitle: data.toDate?.convertUtcToZone(timezone) ?? '',
                            titleWidth: commonWidth,
                          ),
                          ShiftRow(
                            title: '${l10n.address}: ',
                            subTitle: data.site?.address?.fullAddress ?? '',
                            titleWidth: commonWidth,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
              Row(
                children: [
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapViewInfo,
                      child: Text(
                        l10n.viewInfo,
                        style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                      ),
                    ),
                  ),
                ],
              ),
            ],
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
                          TextShimmer(width: 90),
                          TextShimmer(width: 120),
                          TextShimmer(width: 190),
                          TextShimmer(width: 60),
                          TextShimmer(width: 100),
                          TextShimmer(width: 180),
                          TextShimmer(width: 90),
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
                    SizedBox(height: 40),
                    Center(child: TextShimmer(width: 100)),
                    SizedBox(height: 40),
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

class ShiftRow extends StatelessWidget {
  final String title;
  final String subTitle;
  final IconData? icon;
  final int? titleFlex;
  final int? subTitleFlex;
  final double? titleWidth;

  const ShiftRow({
    super.key,
    required this.title,
    required this.subTitle,
    this.icon,
    this.titleFlex,
    this.subTitleFlex,
    this.titleWidth,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: titleWidth ?? 100,
          child: Row(
            spacing: Spacing.small,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              if (icon != null) Icon(icon, color: context.colorScheme.primary, size: 16),
              Flexible(
                child: Text(
                  title,
                  style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.outline.applyOpacity(0.5)),
                ),
              ),
            ],
          ),
        ),
        const Gap(Spacing.small),
        Expanded(child: Text(subTitle, style: context.textTheme.bodySmall)),
      ],
    );
  }
}

/// filter shift dialog
Future<Map<String, String?>?> filterShiftDialog({
  required BuildContext context,
  required List<String> siteList,
  required String? selectSite,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  required DateTime joinDate,
}) async {
  final l10n = context.localizations;
  final commonRepo = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepo.getCompanyTimeZone();
  DateTime now = getTimezoneCurrentDate(timezone);

  return await showDialog<Map<String, String?>>(
    context: context,
    builder: (_) {
      return CustomAlertDialog(
        title: l10n.filter,
        descriptionWidget: Padding(
          padding: const EdgeInsetsGeometry.only(top: Spacing.small + 2),
          child: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                spacing: Spacing.small,
                children: [
                  Expanded(
                    child: ValueListenableBuilder(
                      valueListenable: fromDateController,
                      builder: (context, value, child) => InputFieldDecoration(
                        labelText: l10n.fromDate,
                        child: CommonTextField(
                          controller: fromDateController,
                          hintText: l10n.select,
                          readOnly: true,
                          suffixIcon: fromDateController.text.isNullOrEmpty
                              ? const Icon(Icons.calendar_month)
                              : IconButton(
                                  icon: const Icon(Icons.close),
                                  onPressed: () => fromDateController.clear(),
                                  onLongPress: () {},
                                ),
                          onTap: () async {
                            await pickDate(
                              context: context,
                              initialDate: fromDateController.text.isNullOrEmpty
                                  ? now
                                  : DateTime.parse(fromDateController.text),
                              controller: fromDateController,
                              firstDate: joinDate,
                              lastDate: now.copyWith(year: now.year + 5),
                              onChanged: (date) {
                                fromDateController.text = date;
                                if (!toDateController.text.isNullOrEmpty) {
                                  if (DateTime.parse(
                                    toDateController.text,
                                  ).isBefore(DateTime.parse(fromDateController.text))) {
                                    toDateController.clear();
                                  }
                                }
                              },
                            );
                          },
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: ValueListenableBuilder(
                      valueListenable: toDateController,
                      builder: (context, value, child) => InputFieldDecoration(
                        labelText: l10n.toDate,
                        child: CommonTextField(
                          controller: toDateController,
                          hintText: l10n.select,
                          readOnly: true,
                          suffixIcon: toDateController.text.isNullOrEmpty
                              ? const Icon(Icons.calendar_month)
                              : IconButton(
                                  icon: const Icon(Icons.close),
                                  onPressed: () => toDateController.clear(),
                                  onLongPress: () {},
                                ),
                          onTap: () async {
                            final fromDateText = fromDateController.text;
                            DateTime? fromDate;
                            if (fromDateText.isNotEmpty) {
                              try {
                                fromDate = DateFormat('yyyy-MM-dd').parse(fromDateText);
                              } catch (_) {}
                            }
                            await pickDate(
                              context: context,
                              controller: toDateController,
                              initialDate: () {
                                if (toDateController.text.isNullOrEmpty) {
                                  return (fromDate != null && fromDate.isAfter(now)) ? fromDate : now;
                                } else {
                                  return DateTime.parse(toDateController.text);
                                }
                              }(),
                              firstDate: fromDate ?? joinDate,
                              lastDate: now.copyWith(year: now.year + 5),
                              onChanged: (date) => toDateController.text = date,
                            );
                          },
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        action: ElevatedButton(
          onPressed: () async {
            if (context.mounted) {
              context.pop({
                'selectSite': selectSite,
                'fromDate': fromDateController.text,
                'toDate': toDateController.text,
              });
            }
          },
          style: ElevatedButtonPrimaryStyle(context),
          child: Text(l10n.apply),
        ),
        // description: '------------------------------------',
        descriptionTextAlign: AlignmentDirectional.center,
      );
    },
  );
}
