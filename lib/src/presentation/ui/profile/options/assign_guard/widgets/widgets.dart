import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

Widget iconTextRow({required IconData icon, required String text, required Color color, required Color textColor}) {
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.center,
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

class ScheduleItemView extends StatefulWidget {
  const ScheduleItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapCancel,
    this.showEditButton = true,
    this.showDeleteButton = true,
  });

  final ScheduleResponseData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  final VoidCallback onTapCancel;
  final bool showEditButton;
  final bool showDeleteButton;

  @override
  State<ScheduleItemView> createState() => _ScheduleItemViewState();
}

class _ScheduleItemViewState extends State<ScheduleItemView> {
  DateTime? startDateTime;
  DateTime? endDateTime;
  String startTime = '';
  String endTime = '';

  @override
  void initState() {
    getConvertedDateTime(widget.data);
    super.initState();
  }

  Future<void> getConvertedDateTime(ScheduleResponseData data) async {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    DateTimeResult shiftDateTime = await convertCompanyTimeZoneToLocalTimeZone(
      timezone,
      timezone,
      data.fromDate ?? DateTime.now(),
      data.toDate ?? DateTime.now(),
      data.shift?.startTime ?? '',
      data.shift?.endTime ?? '',
    );

    startDateTime = shiftDateTime.startDateTime;
    endDateTime = shiftDateTime.endDateTime;
    startTime = shiftDateTime.startTime;
    endTime = shiftDateTime.endTime;
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final localizations = context.localizations;
    CancelStatus status = CancelStatus.values.firstWhere((e) => e.value == widget.data.isCancel);
    bool isEditOrCancelSchedule =
        !(widget.data.site?.isDeleted == 1 || widget.data.guard?.isDeleted == 1 || widget.data.shift?.isDeleted == 1);
    bool isEditSchedule =
        !(widget.data.site?.isActive == ActiveStatus.inactive.value ||
            widget.data.guard?.isActive == ActiveStatus.inactive.value ||
            widget.data.shift?.isActive == ActiveStatus.inactive.value);
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  mainAxisAlignment: MainAxisAlignment.center,
                  spacing: Spacing.normal,
                  children: [
                    const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.start,
                        children: [
                          Text(widget.data.guard?.name ?? '', style: context.textTheme.titleMedium),
                          iconTextRow(
                            icon: Icons.phone,
                            text: widget.data.guard?.mobile ?? '',
                            color: colorScheme.primary,
                            textColor: colorScheme.onSurface,
                          ),
                        ],
                      ),
                    ),
                    if (status == CancelStatus.cancel) ...[
                      const Gap(Spacing.small),
                      Container(
                        decoration: BoxDecoration(
                          borderRadius: ShapeBorderRadius.small,
                          color: colorScheme.error.applyOpacity(0.2),
                        ),
                        padding: PaddingValue.xSmall,
                        child: Text(
                          status.getLocalizedValue(),
                          style: context.textTheme.labelSmall?.copyWith(color: colorScheme.error),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(localizations.siteDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    iconTextRow(
                      icon: Icons.place,
                      text: widget.data.site?.name ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.phone,
                      text: widget.data.site?.mobile ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(localizations.shiftDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    iconTextRow(
                      icon: Icons.sunny,
                      text: widget.data.shift?.shiftName ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                    if (startDateTime != null && endDateTime != null) ...[
                      iconTextRow(
                        icon: Icons.access_time_outlined,
                        text: '$startTime-$endTime',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurface,
                      ),
                      iconTextRow(
                        icon: Icons.calendar_month_outlined,
                        text:
                            '${DateFormat('yyyy-MM-dd').format(startDateTime!)} To ${DateFormat('yyyy-MM-dd').format(endDateTime!)}',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurface,
                      ),
                    ],
                  ],
                ),
              ),
              if (widget.data.instructions!.isNotEmpty) ...[
                const CommonDivider(paddingSize: Spacing.none),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(localizations.instruction, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                      const Gap(Spacing.small),
                      CommonCard(
                        padding: PaddingValue.medium,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: List.generate(widget.data.instructions?.length ?? 0, (index) {
                            final instruction = widget.data.instructions![index];
                            return Padding(
                              padding: const EdgeInsets.only(bottom: Spacing.medium),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Padding(
                                    padding: const EdgeInsets.only(bottom: Spacing.xSmall),
                                    child: Text(
                                      '${index + 1}. ${instruction.title ?? ''}',
                                      style: context.textTheme.titleSmall,
                                    ),
                                  ),
                                  IgnorePointer(
                                    ignoring: true,
                                    child: QuillReadMoreViewer(rawDescription: instruction.description ?? ''),
                                  ),
                                ],
                              ),
                            );
                          }),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  if (widget.showEditButton && isEditOrCancelSchedule && isEditSchedule)
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: widget.onTapEdit,
                        child: Text(
                          localizations.edit,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                        ),
                      ),
                    ),
                  if (widget.showDeleteButton && widget.showEditButton && isEditOrCancelSchedule && isEditSchedule)
                    SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  if (widget.showDeleteButton)
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: widget.onTapDelete,
                        child: Text(
                          localizations.delete,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                        ),
                      ),
                    ),
                  if ((widget.showDeleteButton || widget.showEditButton) && isEditOrCancelSchedule)
                    SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  if (isEditOrCancelSchedule)
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: widget.onTapCancel,
                        child: Text(
                          status == CancelStatus.cancel ? localizations.active : localizations.cancel,
                          style: context.textTheme.bodyMedium?.copyWith(
                            color: status == CancelStatus.cancel ? StatusColor.of(context).success : colorScheme.error,
                          ),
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

class ScheduleItemShimmer extends StatelessWidget {
  const ScheduleItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              /// Guard Section Shimmer
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    IconShimmer(),
                    // CircleAvatar shimmer (radius 30 = 60px diameter)
                    Gap(Spacing.medium),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 140), // Guard name
                          Gap(Spacing.xSmall),
                          _IconTextRowShimmer(), // Guard mobile
                        ],
                      ),
                    ),
                    // Optional cancel status shimmer
                    Gap(Spacing.small),
                    _CancelStatusShimmer(),
                  ],
                ),
              ),

              /// Site Details Section Shimmer
              const CommonDivider(paddingSize: Spacing.none),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 80), // "Site Details" title
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Site name
                    _IconTextRowShimmer(), // Site mobile
                    _IconTextRowShimmer(), // Site time
                  ],
                ),
              ),

              /// Shift Details Section Shimmer
              const CommonDivider(paddingSize: Spacing.none),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 85), // "Shift Details" title
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Shift name
                    _IconTextRowShimmer(), // Shift time
                  ],
                ),
              ),

              /// Action Buttons Shimmer
              const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  const Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 40)), // Edit button
                    ),
                  ),
                  SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  const Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 50)), // Delete button
                    ),
                  ),
                  SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  const Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 50)), // Cancel/Active button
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

/// Helper widget for icon + text row shimmer
class _IconTextRowShimmer extends StatelessWidget {
  const _IconTextRowShimmer();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconShimmer(size: 20), // Icon shimmer
          Gap(Spacing.xSmall),
          TextShimmer(width: 100), // Text shimmer
        ],
      ),
    );
  }
}

/// Helper widget for cancel status badge shimmer
class _CancelStatusShimmer extends StatelessWidget {
  const _CancelStatusShimmer();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: Colors.grey.applyOpacity(0.2)),
      padding: PaddingValue.xSmall,
      child: const TextShimmer(width: 60), // Cancel status text
    );
  }
}

Future<void> onCancelSchedule(BuildContext context, {required VoidCallback onTap, required CancelStatus status}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(
          status == CancelStatus.cancel ? LottieFiles.success : LottieFiles.cancel,
          fit: BoxFit.cover,
        ),
        title: status == CancelStatus.cancel ? localizations.active : localizations.cancel,
        description: localizations.cancelScheduleDesc(
          status == CancelStatus.cancel ? localizations.active.toLowerCase() : localizations.cancel.toLowerCase(),
        ),
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.noLabel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.yesLabel),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onDeleteSchedule(BuildContext context, {required VoidCallback onTap}) async {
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

/// filter Schedule dialog
Future<Map<String, String?>?> filterScheduleDialog({
  required BuildContext context,
  required String? selectStatus,
  required List<String> siteList,
  required List<String> guardList,
  required String? selectSite,
  required String? selectGuard,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  required DateTime joinDate,
}) async {
  final l10n = context.localizations;
  List<String?> statusList = CancelStatus.values.map((element) => element.getLocalizedValue()).toList();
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
                labelText: l10n.selectStatus,
                child: CustomDropDown(
                  items: statusList,
                  value: selectStatus,
                  dropDownPadding: false,
                  onChanged: (value) => selectStatus = value,
                  hintText: l10n.selectStatus,
                ),
              ),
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
                'selectStatus': selectStatus,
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
