import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class ShiftingItemShimmer extends StatelessWidget {
  const ShiftingItemShimmer({super.key});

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
                          Row(
                            children: [
                              Expanded(child: TextShimmer(width: 120)),
                              Gap(Spacing.small),
                              TextShimmer(width: 60),
                            ],
                          ),
                          CommonDivider(paddingSize: Spacing.xSmall),
                          TextShimmer(width: 140),
                          TextShimmer(width: 140),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(padding: EdgeInsets.symmetric(vertical: 12), child: TextShimmer(width: 100)),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                  CommonVerticalDivider(),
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

class SliverShiftingList extends StatelessWidget {
  const SliverShiftingList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class ShiftingItemView extends StatelessWidget {
  const ShiftingItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapActiveInactive,
    this.showDeleteButton = true,
    this.showEditButton = true,
    this.showActiveInactiveButton = true,
  });

  final ShiftingModel data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTapDelete;
  final bool showDeleteButton;
  final bool showEditButton;
  final bool showActiveInactiveButton;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    bool isEditOrCancelSchedule = !(data.site?.isDeleted == 1);
    bool isSiteActive = data.site?.isActive == ActiveStatus.active.value;

    return CommonCard(
      child: Column(
        children: [
          Padding(
            padding: PaddingValue.normal,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnShift),
                const SizedBox(width: Spacing.normal),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(data.shiftName ?? '', style: context.textTheme.titleMedium)),
                          const Gap(Spacing.xSmall),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                height: 8,
                                width: 8,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: data.isActive == ActiveStatus.active.value
                                      ? StatusColor.of(context).success
                                      : context.colorScheme.error,
                                ),
                              ),
                              const Gap(Spacing.xSmall),
                              Text(
                                data.isActive == ActiveStatus.active.value
                                    ? (ActiveStatus.active.getLocalizedValue())
                                    : (ActiveStatus.inactive.getLocalizedValue()),
                                style: context.textTheme.bodyMedium?.copyWith(
                                  color: data.isActive == ActiveStatus.active.value
                                      ? StatusColor.of(context).success.applyOpacity(0.6)
                                      : context.colorScheme.error.applyOpacity(0.6),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                      const CommonDivider(paddingSize: Spacing.xSmall),
                      iconTextRow(
                        iconWidget: SvgImageFromAsset.square(
                          SvgIcons.icnShift,
                          size: 16,
                          color: colorScheme.onPrimaryContainer,
                        ),
                        text:
                            '${convertTo12HourFormat(data.startTime ?? '')} - ${convertTo12HourFormat(data.endTime ?? '')}',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurface,
                      ),
                      iconTextRow(
                        iconWidget: SvgImageFromAsset.square(
                          SvgIcons.icnSite,
                          size: 16,
                          color: colorScheme.onPrimaryContainer,
                        ),
                        text: data.site?.name ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurface,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (showActiveInactiveButton && isEditOrCancelSchedule) ...[
            const CommonDivider(paddingSize: Spacing.none),
            TextButton(
              style: ButtonStyle(
                overlayColor: const WidgetStatePropertyAll(Colors.transparent),
                fixedSize: WidgetStatePropertyAll(Size(context.width, 0)),
                visualDensity: VisualDensity.comfortable,
              ),

              onPressed: onTapActiveInactive,
              child: Text(
                data.isActive == ActiveStatus.active.value
                    ? (ActiveStatus.inactive.getLocalizedValue())
                    : (ActiveStatus.active.getLocalizedValue()),
                style: context.textTheme.bodyMedium?.copyWith(
                  color: data.isActive == ActiveStatus.active.value
                      ? context.colorScheme.error
                      : StatusColor.of(context).success,
                ),
              ),
            ),
          ],
          if (showDeleteButton || showEditButton) ...[
            const CommonDivider(paddingSize: Spacing.none),
            IntrinsicHeight(
              child: Row(
                children: [
                  if (showEditButton && isEditOrCancelSchedule && isSiteActive)
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(
                          overlayColor: WidgetStatePropertyAll(Colors.transparent),
                          visualDensity: VisualDensity.comfortable,
                        ),
                        onPressed: onTapEdit,
                        child: Text(
                          AppLocalizations.of(context).edit,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimaryContainer),
                        ),
                      ),
                    ),
                  if (showDeleteButton && showEditButton && isEditOrCancelSchedule && isSiteActive)
                    CommonVerticalDivider(
                      height: null,
                      color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5),
                    ),
                  if (showDeleteButton)
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(
                          overlayColor: WidgetStatePropertyAll(Colors.transparent),
                          visualDensity: VisualDensity.comfortable,
                        ),
                        onPressed:
                            /*data.isActive == 1
                              ?*/
                            onTapDelete,
                        /*: () {
                                showErrorMessage(context: context, content: context.localizations.pleaseActiveShiftingToDelete);
                              }*/
                        child: Text(
                          AppLocalizations.of(context).delete,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

Future<void> onDeleteShifting(BuildContext context, {required VoidCallback onTap}) async {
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
                onPressed: () => context.pop(),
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

Future<void> onActiveInActiveShift(BuildContext context, {required VoidCallback onTap, required bool isActive}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: isActive ? localizations.inactiveShift : localizations.activeShift,
        description: localizations.activeInactiveEmployeeDesc(
          isActive ? localizations.inActiveThisShift : localizations.activeThisShift,
        ),
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(isActive ? localizations.inActive : localizations.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<Map<String, dynamic>?> shiftingFilterStatusDialog({
  required BuildContext context,
  required String? selectStatus,
  required bool hasAppliedFilters,
  bool showSiteFilter = false,
  List<String> siteList = const [],
  String? selectSite,
}) async {
  final l10n = context.localizations;
  final statusList = [
    ActiveStatus.all.getLocalizedValue(),
    ActiveStatus.active.getLocalizedValue(),
    ActiveStatus.inactive.getLocalizedValue(),
  ];

  String? tempStatus = selectStatus;
  String? tempSite = selectSite;

  return showModalBottomSheet<Map<String, dynamic>?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.shiftingList,
            onClear: hasAppliedFilters ? () => ctx.pop({'reset': true}) : null,
            onApply: () => ctx.pop({'status': tempStatus, 'selectSite': tempSite}),
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (showSiteFilter)
                  InputFieldDecoration(
                    labelText: l10n.selectSite,
                    child: CustomDropDown(
                      dropDownPadding: false,
                      items: siteList,
                      value: tempSite,
                      noDataText: l10n.noSiteAvailable,
                      onChanged: (value) => setState(() => tempSite = value),
                      hintText: l10n.selectSite,
                    ),
                  ),
                InputFieldDecoration(
                  labelText: l10n.selectStatus,
                  child: CustomDropDown(
                    items: statusList,
                    value: tempStatus,
                    dropDownPadding: false,
                    onChanged: (value) => setState(() => tempStatus = value),
                    hintText: '',
                  ),
                ),
              ],
            ),
          );
        },
      );
    },
  );
}

String convertTo12HourFormat(String time24) {
  try {
    final dateTime = DateFormat('HH:mm').parse(time24);
    return DateFormat('hh:mm a').format(dateTime);
  } catch (e) {
    return time24;
  }
}
