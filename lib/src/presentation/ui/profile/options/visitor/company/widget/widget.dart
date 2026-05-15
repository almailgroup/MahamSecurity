import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class CompanyVisitorItemView extends StatelessWidget {
  const CompanyVisitorItemView({
    super.key,
    required this.data,
    this.showDeleteButton = true,
    required this.onTapDelete,
  });

  final VisitorData data;
  final bool showDeleteButton;
  final VoidCallback onTapDelete;

  @override
  Widget build(BuildContext context) {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final ThemeData(:colorScheme) = context.theme;
    final localizations = context.localizations;
    final purpose = VisitOfPurpose.values.firstWhereOrNull((element) => element.type == data.purpose)?.value ?? '';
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
                    const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnVisitorLog),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(data.name ?? '', style: context.textTheme.titleMedium),
                          CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                          VisitorRow(title: localizations.mobile, subTitle: data.mobile ?? ''),
                          VisitorRow(
                            title: localizations.checkin,
                            subTitle: data.checkIn?.convertUtcToZone(timezone) ?? '',
                          ),
                          if (data.checkOut != null)
                            VisitorRow(
                              title: localizations.checkout,
                              subTitle: data.checkOut?.convertUtcToZone(timezone) ?? '',
                            ),
                          if (!data.vehicleNo.isNullOrEmpty)
                            VisitorRow(title: localizations.vehicleNo, subTitle: data.vehicleNo ?? ''),
                          if (!data.civilId.isNullOrEmpty)
                            VisitorRow(title: localizations.civilId, subTitle: data.civilId ?? ''),
                          if (!data.passportNumber.isNullOrEmpty)
                            VisitorRow(title: localizations.passportNumber, subTitle: data.passportNumber ?? ''),
                          VisitorRow(title: localizations.purpose, subTitle: purpose),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Flexible(
                                child: Text(
                                  localizations.notes,
                                  style: context.textTheme.bodyMedium?.copyWith(
                                    color: context.colorScheme.outline.applyOpacity(0.5),
                                  ),
                                ),
                              ),
                              const Gap(Spacing.small),
                              Expanded(
                                flex: 2,
                                child: ReadMoreText(
                                  data.notes ?? '',
                                  trimMode: TrimMode.Line,
                                  trimLines: 2,
                                  trimCollapsedText: localizations.readMore,
                                  trimExpandedText: localizations.readLess,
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
                  ],
                ),
              ),

              /// Guard
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(localizations.guardDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    iconTextRow(
                      icon: Icons.person,
                      text: data.guard?.name ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.phone,
                      text: data.guard?.mobile ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.email,
                      text: data.guard?.email ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),

              ///Site
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(localizations.siteDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    iconTextRow(
                      icon: Icons.place,
                      text: data.site?.name ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.phone,
                      text: data.site?.mobile ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.email,
                      text: data.site?.email ?? '',
                      color: colorScheme.primary,
                      textColor: colorScheme.onSurface,
                    ),
                  ],
                ),
              ),

              if (showDeleteButton) ...[
                /// Delete Button
                CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                Row(
                  children: [
                    Expanded(
                      child: TextButton(
                        style: ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.red.applyOpacity(0.2))),
                        onPressed: onTapDelete,
                        child: Text(
                          localizations.delete,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ],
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
    final ThemeData(:colorScheme) = context.theme;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Gap(Spacing.xSmall),

              /// Visitor Section Shimmer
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
                    const IconShimmer(), // CircleAvatar shimmer
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const TextShimmer(width: 140), // Visitor name
                          CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                          const _VisitorRowShimmer(), // Mobile
                          const _VisitorRowShimmer(), // Check-in
                          const _VisitorRowShimmer(), // Check-out
                          const _VisitorRowShimmer(), // Vehicle no
                          const _VisitorRowShimmer(), // Purpose
                          // Notes section
                          const Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Flexible(child: TextShimmer(width: 60)), // "Notes" label
                              Gap(Spacing.small),
                              Expanded(
                                flex: 2,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    TextShimmer(width: double.infinity), // Notes line 1
                                    Gap(Spacing.xSmall),
                                    TextShimmer(width: 120), // Notes line 2
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              /// Guard Section Shimmer
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 90), // "Guard Details"
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Guard name
                    _IconTextRowShimmer(), // Guard mobile
                    _IconTextRowShimmer(), // Guard email
                  ],
                ),
              ),

              /// Site Section Shimmer
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 80), // "Site Details"
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Site name
                    _IconTextRowShimmer(), // Site mobile
                    _IconTextRowShimmer(), // Site email
                  ],
                ),
              ),

              /// Delete Button Shimmer
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
              const Row(
                children: [
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: Spacing.small),
                      child: Center(child: TextShimmer(width: 60)), // "Delete" button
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

/// Helper widget for visitor row shimmer (label + value)
class _VisitorRowShimmer extends StatelessWidget {
  const _VisitorRowShimmer();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Flexible(child: TextShimmer(width: 70)), // Label
          Gap(Spacing.small),
          Expanded(
            flex: 2,
            child: TextShimmer(width: 120), // Value
          ),
        ],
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
        children: [
          IconShimmer(size: 20), // Icon shimmer
          Gap(Spacing.small),
          TextShimmer(width: 150), // Text shimmer
        ],
      ),
    );
  }
}

/// filter visitor dialog
Future<Map<String, String?>?> filterVisitorDialog({
  required BuildContext context,
  required List<String> siteList,
  required List<String> guardList,
  required String? selectSite,
  required String? selectGuard,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  required bool isGuard,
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
              if (!isGuard) ...[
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
              ],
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
                              firstDate: now.copyWith(year: now.year - 5),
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
                              firstDate: fromDate ?? now.copyWith(year: now.year - 5),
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
