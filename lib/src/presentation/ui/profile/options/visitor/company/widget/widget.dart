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
                          if (!data.reason.isNullOrEmpty)
                            VisitorRow(title: localizations.reason, subTitle: data.reason ?? ''),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Flexible(
                                child: Text(
                                  localizations.notes,
                                  style: context.textTheme.bodyMedium?.copyWith(
                                    color: context.colorScheme.onPrimaryContainer,
                                  ),
                                ),
                              ),
                              const Gap(Spacing.small),
                              Expanded(
                                flex: 2,
                                child: ReadMoreText(
                                  data.notes ?? '',
                                  trimMode: TrimMode.line,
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
                    Text(localizations.employeeDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    iconTextRow(
                      icon: Icons.person,
                      text: data.guard?.name ?? '',
                      color: colorScheme.onPrimaryContainer,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.phone,
                      text: data.guard?.mobile ?? '',
                      color: colorScheme.onPrimaryContainer,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.email,
                      text: data.guard?.email ?? '',
                      color: colorScheme.onPrimaryContainer,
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
                      color: colorScheme.onPrimaryContainer,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.phone,
                      text: data.site?.mobile ?? '',
                      color: colorScheme.onPrimaryContainer,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.email,
                      text: data.site?.email ?? '',
                      color: colorScheme.onPrimaryContainer,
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

// ---------------------------------------------------------------------------
// Filter Visitor result model
// ---------------------------------------------------------------------------

class FilterVisitorResult {
  const FilterVisitorResult({this.selectSite, this.selectGuard, this.fromDate, this.toDate, this.reset = false});

  final SiteData? selectSite;
  final GuardResponseData? selectGuard;
  final String? fromDate;
  final String? toDate;
  final bool reset;
}

// ---------------------------------------------------------------------------
// Public helper to open the Visitor filter dialog
// ---------------------------------------------------------------------------

Future<FilterVisitorResult?> showFilterVisitorDialog({
  required BuildContext context,
  required List<SiteData> siteList,
  required List<GuardResponseData> guardList,
  required SiteData? selectSite,
  required GuardResponseData? selectGuard,
  required String? fromDate,
  required String? toDate,
  required bool isGuard,
  bool showSiteFilter = true,
  bool hasAppliedFilters = false,
}) {
  return showModalBottomSheet<FilterVisitorResult>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) => FilterVisitorDialog(
      siteList: siteList,
      guardList: guardList,
      selectSite: selectSite,
      selectGuard: selectGuard,
      fromDate: fromDate,
      toDate: toDate,
      isGuard: isGuard,
      showSiteFilter: showSiteFilter,
      hasAppliedFilters: hasAppliedFilters,
    ),
  );
}

// ---------------------------------------------------------------------------
// FilterVisitorDialog – StatefulWidget with ValueNotifier-based state
// ---------------------------------------------------------------------------

class FilterVisitorDialog extends StatefulWidget {
  const FilterVisitorDialog({
    super.key,
    required this.siteList,
    required this.guardList,
    required this.selectSite,
    required this.selectGuard,
    required this.fromDate,
    required this.toDate,
    required this.isGuard,
    this.showSiteFilter = true,
    this.hasAppliedFilters = false,
  });

  final List<SiteData> siteList;
  final List<GuardResponseData> guardList;
  final SiteData? selectSite;
  final GuardResponseData? selectGuard;
  final String? fromDate;
  final String? toDate;
  final bool isGuard;
  final bool showSiteFilter;
  final bool hasAppliedFilters;

  @override
  State<FilterVisitorDialog> createState() => _FilterVisitorDialogState();
}

class _FilterVisitorDialogState extends State<FilterVisitorDialog> {
  late final ValueNotifier<SiteData?> _siteNotifier;
  late final ValueNotifier<GuardResponseData?> _guardNotifier;
  late final ValueNotifier<List<GuardResponseData>> _filteredGuardsNotifier;

  late final TextEditingController _fromDateController;
  late final TextEditingController _toDateController;

  late final CommonRepository _commonRepo;
  late final String _timezone;
  late DateTime _now;

  @override
  void initState() {
    super.initState();
    _commonRepo = RepositoryProvider.of<CommonRepository>(context);
    _timezone = _commonRepo.getCompanyTimeZone();
    _now = getTimezoneCurrentDate(_timezone);

    _siteNotifier = ValueNotifier(widget.selectSite);
    _guardNotifier = ValueNotifier(widget.selectGuard);
    _filteredGuardsNotifier = ValueNotifier(_guardsForSite(widget.selectSite));

    _fromDateController = TextEditingController(text: _formatToDisplayDate(widget.fromDate));
    _toDateController = TextEditingController(text: _formatToDisplayDate(widget.toDate));
  }

  static String _formatToDisplayDate(String? dateStr) {
    if (dateStr == null || dateStr.trim().isEmpty) return '';
    final trimmed = dateStr.trim();
    if (RegExp(r'^\d{2}-\d{2}-\d{4}$').hasMatch(trimmed)) return trimmed;
    try {
      final parsed = DateFormat('yyyy-MM-dd').parse(trimmed);
      return DateFormat('dd-MM-yyyy').format(parsed);
    } catch (_) {
      return trimmed;
    }
  }

  static String _formatToApiDate(String? dateStr) {
    if (dateStr == null || dateStr.trim().isEmpty) return '';
    final trimmed = dateStr.trim();
    if (RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(trimmed)) return trimmed;
    try {
      final parsed = DateFormat('dd-MM-yyyy').parse(trimmed);
      return DateFormat('yyyy-MM-dd').format(parsed);
    } catch (_) {
      return trimmed;
    }
  }

  @override
  void dispose() {
    _siteNotifier.dispose();
    _guardNotifier.dispose();
    _filteredGuardsNotifier.dispose();
    _fromDateController.dispose();
    _toDateController.dispose();
    super.dispose();
  }

  List<GuardResponseData> _guardsForSite(SiteData? site) {
    if (site == null) return widget.guardList;
    return widget.guardList.where((g) => g.effectiveSiteId == site.id).toList();
  }

  void _onSiteSelected(SiteData? site) {
    _siteNotifier.value = site;
    final filtered = _guardsForSite(site);
    _filteredGuardsNotifier.value = filtered;
    if (site != null) {
      final currentGuard = _guardNotifier.value;
      if (currentGuard != null && currentGuard.effectiveSiteId != site.id) {
        _guardNotifier.value = null;
      }
    }
  }

  void _onGuardSelected(GuardResponseData? guard) {
    _guardNotifier.value = guard;
    if (guard != null && widget.showSiteFilter) {
      final guardSiteId = guard.effectiveSiteId;
      final matchingSite = widget.siteList.firstWhereOrNull((s) => s.id == guardSiteId);
      if (matchingSite != null && matchingSite != _siteNotifier.value) {
        _siteNotifier.value = matchingSite;
        _filteredGuardsNotifier.value = _guardsForSite(matchingSite);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return CommonFilterBottomSheet(
      title: l10n.filter,
      subtitle: l10n.visitorList,
      onClear: widget.hasAppliedFilters
          ? () {
              if (context.mounted) {
                context.pop(const FilterVisitorResult(reset: true));
              }
            }
          : null,
      onApply: () {
        if (context.mounted) {
          context.pop(
            FilterVisitorResult(
              selectSite: _siteNotifier.value,
              selectGuard: _guardNotifier.value,
              fromDate: _formatToApiDate(_fromDateController.text),
              toDate: _formatToApiDate(_toDateController.text),
            ),
          );
        }
      },
      child: Column(
        spacing: Spacing.medium,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!widget.isGuard) ...[
            if (widget.showSiteFilter)
              InputFieldDecoration(
                labelText: l10n.selectSite,
                child: ValueListenableBuilder<SiteData?>(
                  valueListenable: _siteNotifier,
                  builder: (_, site, _) => CustomDropDown<SiteData>(
                    dropDownPadding: false,
                    enableSearch: true,
                    items: widget.siteList,
                    value: site,
                    noDataText: l10n.noSiteAvailable,
                    itemModel: (s) => s?.nameWithEmail ?? '',
                    onChanged: _onSiteSelected,
                    hintText: l10n.selectSite,
                  ),
                ),
              ),
            InputFieldDecoration(
              labelText: l10n.selectEmployee,
              child: ValueListenableBuilder<List<GuardResponseData>>(
                valueListenable: _filteredGuardsNotifier,
                builder: (_, guards, _) => ValueListenableBuilder<GuardResponseData?>(
                  valueListenable: _guardNotifier,
                  builder: (_, guard, _) => CustomDropDown<GuardResponseData>(
                    dropDownPadding: false,
                    enableSearch: true,
                    items: guards,
                    value: guard,
                    noDataText: l10n.noEmployeeAvailable,
                    itemModel: (g) => g?.nameWithEmail ?? '',
                    onChanged: _onGuardSelected,
                    hintText: l10n.selectEmployee,
                  ),
                ),
              ),
            ),
          ],
          CommonDateRangeRow(
            fromDateController: _fromDateController,
            toDateController: _toDateController,
            firstDate: _now.copyWith(year: _now.year - 5),
            lastDate: _now,
          ),
        ],
      ),
    );
  }
}
