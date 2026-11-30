import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class SiteItemShimmer extends StatelessWidget {
  const SiteItemShimmer({super.key});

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
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 140),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 140),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 90),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 150),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                child: TextShimmer(width: 100),
              ),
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

class SliverSiteList extends StatelessWidget {
  const SliverSiteList({super.key, required this.itemCount, required this.itemBuilder});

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

class SiteItemView extends StatelessWidget {
  const SiteItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapChangePassword,
    required this.onTapActiveInactive,
    this.onTapDetail,
    this.showEditButton = true,
    this.showDeleteButton = true,
    this.showChangePasswordButton = true,
  });

  final bool showEditButton;
  final bool showDeleteButton;
  final bool showChangePasswordButton;
  final SiteData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTapDelete;
  final VoidCallback onTapChangePassword;
  final VoidCallback? onTapDetail;

  @override
  Widget build(BuildContext context) {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final ThemeData(:colorScheme) = context.theme;
    final l10n = context.localizations;
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
          child: CommonCard(
            child: Column(
              children: [
                GestureDetector(
                  onTap: onTapDetail,
                  child: Padding(
                    padding: const EdgeInsetsDirectional.only(
                      start: Spacing.normal,
                      end: Spacing.normal,
                      top: Spacing.normal,
                      bottom: Spacing.normal,
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnSite),
                        const Gap(Spacing.normal),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(child: Text(data.name ?? '', style: context.textTheme.titleMedium)),
                                  const Gap(Spacing.xSmall),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.start,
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
                              CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.onPrimaryContainer.applyOpacity(0.3)),
                              iconTextRow(
                                icon: Icons.phone,
                                text: data.mobile ?? '',
                                color: colorScheme.onPrimaryContainer,
                                textColor: colorScheme.onSurface,
                              ),
                              iconTextRow(
                                icon: Icons.email,
                                text: data.email ?? '',
                                color: colorScheme.onPrimaryContainer,
                                textColor: colorScheme.onSurface,
                              ),
                              iconTextRow(
                                icon: Icons.access_time,
                                text: (data.createdAt ?? DateTime.now()).convertUtcToZone(timezone),
                                color: colorScheme.onPrimaryContainer,
                                textColor: colorScheme.onSurface,
                              ),
                              iconTextRow(
                                icon: Icons.location_pin,
                                text: data.address?.fullAddress ?? '',
                                color: colorScheme.onPrimaryContainer,
                                textColor: colorScheme.onSurface,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const CommonDivider(paddingSize: Spacing.none),
                TextButton(
                  style: ButtonStyle(
                    overlayColor: const WidgetStatePropertyAll(Colors.transparent),
                    fixedSize: WidgetStatePropertyAll(Size(context.width, 40)),
                  ),
                  onPressed: onTapActiveInactive,
                  child: Text(
                    data.isActive == ActiveStatus.active.value
                        ? (ActiveStatus.inactive.getLocalizedValue())
                        : (ActiveStatus.active.getLocalizedValue()),
                    style: context.textTheme.bodyMedium?.copyWith(
                      color: data.isActive == 1 ? context.colorScheme.error : StatusColor.of(context).success,
                    ),
                  ),
                ),
                if (showEditButton || showDeleteButton || showChangePasswordButton)
                  const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    if (showEditButton)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onTapEdit,
                          child: Text(
                            l10n.edit,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimaryContainer),
                          ),
                        ),
                      ),
                    if (showChangePasswordButton && showEditButton) const CommonVerticalDivider(),
                    if (showChangePasswordButton)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onTapChangePassword,
                          child: Text(
                            l10n.changePassword,
                            textAlign: TextAlign.center,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface),
                          ),
                        ),
                      ),
                    if (showDeleteButton && (showChangePasswordButton || showEditButton)) const CommonVerticalDivider(),
                    if (showDeleteButton)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onTapDelete,
                          child: Text(
                            l10n.delete,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                          ),
                        ),
                      ),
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

Future<void> onDeleteSite(BuildContext context, {required VoidCallback onTap}) async {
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

Future<void> onActiveInActiveSite(BuildContext context, {required VoidCallback onTap, required bool isActive}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: isActive ? localizations.inactiveSite : localizations.activeSite,
        description: localizations.activeInactiveEmployeeDesc(
          isActive ? localizations.inActiveThisSite : localizations.activeThisSite,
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

Future<Map<String, dynamic>?> siteFilterStatusDialog({
  required BuildContext context,
  required String? selectStatus,
  required bool hasAppliedFilters,
}) async {
  final l10n = context.localizations;
  final statusList = [
    ActiveStatus.all.getLocalizedValue(),
    ActiveStatus.active.getLocalizedValue(),
    ActiveStatus.inactive.getLocalizedValue(),
  ];
  String? tempStatus = selectStatus;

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
            subtitle: l10n.siteList,
            onClear: hasAppliedFilters ? () => ctx.pop({'reset': true}) : null,
            onApply: () => ctx.pop({'status': tempStatus}),
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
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
