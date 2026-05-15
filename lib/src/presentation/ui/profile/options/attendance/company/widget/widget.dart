import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/attendance_map_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/widgets/widgets.dart';

export 'attendance_map_dialog.dart';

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
                      children: [
                        Expanded(child: TextShimmer(width: 120)),
                        Gap(Spacing.small),
                        TextShimmer(width: 60),
                      ],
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
              Padding(
                padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                child: TextShimmer(width: 100),
              ),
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
      minimum: const EdgeInsets.all(Spacing.large),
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
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    final ThemeData(:colorScheme) = context.theme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final attendanceStatus = AutoAttendanceStatus.values.firstWhereOrNull(
      (element) => element.type == data.autoAttendanceStatus,
    );

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: PaddingValue.normal,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          data.date?.convertUtcToZone(timezone, 'MMM, dd') ?? '',
                          style: textTheme.labelLarge?.copyWith(color: colorScheme.primary),
                        ),
                        Row(
                          children: [
                            if (!data.attendances.isNullOrEmpty)
                              GestureDetector(
                                onTap: () => showAttendanceMapDialog(
                                  context,
                                  data.attendances,
                                  guardName: data.guard?.name ?? '',
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.only(right: Spacing.small),
                                  child: SvgImageFromAsset.square(
                                    SvgIcons.icnLocation,
                                    color: colorScheme.primary,
                                    size: 20,
                                  ),
                                ),
                              ),
                            if (attendanceStatus != AutoAttendanceStatus.present ||
                                attendanceStatus != AutoAttendanceStatus.schedule) ...[
                              Container(
                                padding: const EdgeInsets.all(Spacing.small),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(5),
                                  color: attendanceStatus?.color?.applyOpacity(0.2),
                                ),
                                child: Text(
                                  attendanceStatus?.value ?? '',
                                  style: textTheme.labelLarge?.copyWith(color: attendanceStatus?.color),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                    Text(data.guard?.name?.capitalize ?? '', style: textTheme.titleMedium),
                    if (!(data.site?.name.isNullOrEmpty ?? true)) Text(data.site?.name ?? ''),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: PaddingValue.normal,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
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
                    const Gap(Spacing.small),
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerRight,
                        child: LinkText(
                          spans: [
                            TextSpan(
                              text: l10n.grossHours,
                              style: TextStyle(color: colorScheme.onPrimaryContainer),
                            ),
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
    );
  }
}

/// filter attendance dialog
Future<Map<String, String?>?> filterAttendanceDialog({
  required BuildContext context,
  required List<String> siteList,
  required List<String> guardList,
  required String? selectSite,
  required String? selectGuard,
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
              InputFieldDecoration(
                labelText: l10n.selectSite,
                child: CustomDropDown(
                  dropDownPadding: false,
                  items: siteList,
                  value: selectSite,
                  noDataText: l10n.noSiteAvailable,
                  onChanged: (value) => selectSite = value,
                  hintText: l10n.selectSite,
                ),
              ),
              InputFieldDecoration(
                labelText: l10n.selectGuard,
                child: CustomDropDown(
                  dropDownPadding: false,
                  items: guardList,
                  value: selectGuard,
                  noDataText: l10n.noGuardAvailable,
                  onChanged: (value) => selectGuard = value,
                  hintText: l10n.selectGuard,
                ),
              ),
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
                              lastDate: now,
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
                              initialDate: toDateController.text.isNullOrEmpty
                                  ? now
                                  : DateTime.parse(toDateController.text),
                              firstDate: fromDate ?? joinDate,
                              lastDate: now,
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
                'selectGuard': selectGuard,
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

Future<void> pickDate({
  required BuildContext context,
  required TextEditingController controller,
  required void Function(String formattedDate) onChanged,
  DateTime? initialDate,
  required DateTime firstDate,
  required DateTime lastDate,
}) async {
  final DateTime? dateTime = await showDatePicker(
    context: context,
    initialDate: initialDate,
    firstDate: firstDate,
    lastDate: lastDate,
    initialEntryMode: DatePickerEntryMode.calendarOnly,
  );

  if (dateTime != null) {
    final formattedDate = dateTime.dateFormat('yyyy-MM-dd');
    controller.text = formattedDate;
    if (context.mounted) {
      onChanged(formattedDate);
    }
  }
}
