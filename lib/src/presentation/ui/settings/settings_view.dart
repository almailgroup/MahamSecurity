import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/custom_switch.dart';
import 'package:security_saas/src/presentation/components/expandable_menu_list.dart';
import 'package:security_saas/src/presentation/components/menu_list.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/disable_google_auth.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/theme/theme_bloc.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'logic/settings_bloc.dart';

bool _hasPolicyListPermission(List<String> permissions) {
  return permissions.contains(RolePermissionEnum.policyCreateList.key) ||
      permissions.contains(RolePermissionEnum.policyList.key) ||
      permissions.contains(RolePermissionEnum.policyListAlt.key);
}

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => SettingsBloc(commonRepository: RepositoryProvider.of(context)),
      child: const _SettingsView(),
    );
  }
}

class _SettingsView extends StatefulWidget {
  const _SettingsView();

  @override
  State<_SettingsView> createState() => _SettingsViewState();
}

class _SettingsViewState extends State<_SettingsView> {
  bool showThemeOptions = false;
  final List<Map<String, dynamic>> themeOptions = [
    {'color': AppColors.themeBlue, 'key': 'themeBlue'},
    {'color': AppColors.themeGreen, 'key': 'themeGreen'},
    {'color': AppColors.themeRed, 'key': 'themeRed'},
    {'color': AppColors.themeYellow, 'key': 'themeYellow'},
  ];

  @override
  void initState() {
    super.initState();
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    int getSupportBadgeCount() {
      if (dashboardSummary == null) return 0;
      if (userType == UserType.admin) {
        return dashboardSummary.pendingAdminSupportTickets ?? 0;
      }
      return dashboardSummary.pendingSupportTicketsMenuCount;
    }

    List<Widget> securityWidget = <Widget>[
      Builder(
        builder: (context) {
          final bool googleAuthEnabled = context.select<UserProfileBloc, bool>((value) {
            return (value.state.data?.google2faStatus == 1);
          });

          void onGoogleAuthChanged() {
            if (googleAuthEnabled) {
              showDialog<void>(
                context: context,
                barrierDismissible: false,
                builder: (context) => const DisableGoogleAuthModal(),
              );
            } else {
              context.push('${context.currentPath}/2fa-status');
            }
          }

          return MenuListWidget(
            key: ValueKey(localizations.privacySecurity),
            title: localizations.twoFactorAuthentication,
            onTap: onGoogleAuthChanged,
            showIcon: false,
            isNotification: true,
            widget: SizedBox(
              height: 24,
              width: 42,
              child: Transform.scale(
                scale: 0.8,
                child: CupertinoSwitch(
                  value: googleAuthEnabled,
                  thumbColor: context.colorScheme.onPrimary,
                  activeTrackColor: context.colorScheme.primary,
                  inactiveTrackColor: context.colorScheme.onSurface.applyOpacity(0.2),
                  onChanged: (value) => onGoogleAuthChanged(),
                ),
              ),
            ),
          );
        },
      ),
    ];

    List<Widget> settingWidget = <Widget>[
      if (userType != UserType.company && userType != UserType.companyRole) ...[
        MenuListWidget(
          key: const ValueKey('my-policy'),
          icon: SvgIcons.icnNote,
          title: localizations.myPolicy,
          onTap: () => context.push('${context.currentPath}/my-policy'),
        ),
        if (userType == UserType.guard && (userData?.guardLeavePolicyVisible ?? false))
          MenuListWidget(
            key: const ValueKey('my-leave-policy'),
            icon: SvgIcons.icnLeave,
            title: localizations.leavePolicy,
            onTap: () => context.push('${context.currentPath}/my-leave-policy'),
          ),
      ],
    ];

    List<Widget> appSettingsWidgets = <Widget>[
      MenuListWidget(
        key: const ValueKey('language'),
        icon: SvgIcons.icnLanguage,
        title: localizations.language,
        onTap: () => context.push('${context.currentPath}/language'),
      ),
      MenuListWidget(
        key: const ValueKey('change-password'),
        icon: SvgIcons.icnSecurity,
        title: localizations.changePassword,
        onTap: () => context.push('${context.currentPath}/change-password'),
      ),
      BlocSelector<ThemeBloc, ThemeState, String>(
        selector: (state) => state.selectedThemeColor,
        builder: (context, selectedColor) {
          return Column(
            children: [
              MenuListWidget(
                key: const ValueKey('theme'),
                icon: SvgIcons.icnTheme,
                svgIcon: showThemeOptions ? SvgIcons.icnArrowDown : null,
                title: localizations.changeTheme,
                onTap: () => setState(() => showThemeOptions = !showThemeOptions),
              ),
              if (showThemeOptions)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.medium),
                  child: Column(
                    children: [
                      const Gap(Spacing.medium),
                      Wrap(
                        spacing: Spacing.medium,
                        runSpacing: Spacing.medium,
                        children: themeOptions.map((theme) {
                          final isSelected = selectedColor == theme['key'];
                          return GestureDetector(
                            onTap: () {
                              context.read<ThemeBloc>().add(ThemeColorChanged(theme['key'].toString()));
                            },
                            child: Container(
                              width: 60,
                              height: 60,
                              decoration: BoxDecoration(
                                color: theme['color'] as Color,
                                borderRadius: ShapeBorderRadius.small,
                              ),
                              child: isSelected
                                  ? Icon(
                                      Icons.check,
                                      color: (theme['color'] as Color).computeLuminance() > 0.55
                                          ? const Color(0xFF101828)
                                          : AppColors.offWhiteColor,
                                    )
                                  : null,
                            ),
                          );
                        }).toList(),
                      ),
                      const Gap(Spacing.small),
                      BlocSelector<ThemeBloc, ThemeState, ThemeMode>(
                        selector: (state) => state.themeMode,
                        builder: (context, themeMode) {
                          return Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            spacing: Spacing.small,
                            children: [
                              Text(localizations.darkMode, style: context.textTheme.bodyMedium),
                              CustomSwitch(
                                value: themeMode == ThemeMode.dark,
                                thumbColor: context.colorScheme.onPrimary,
                                activeTrackColor: context.colorScheme.primary,
                                inactiveTrackColor: context.colorScheme.onSurface.applyOpacity(0.2),
                                onChanged: (value) {
                                  final newTheme = value ? ThemeMode.dark : ThemeMode.light;
                                  context.read<ThemeBloc>().add(ThemeChanged(themeMode: newTheme));
                                },
                              ),
                            ],
                          );
                        },
                      ),
                    ],
                  ),
                ),
            ],
          );
        },
      ),
    ];
    final bool canGiveFeedback = userType != null && userType != UserType.admin;

    List<Widget> helpAndLegalWidgets = <Widget>[
      MenuListWidget(
        key: const ValueKey('support'),
        icon: SvgIcons.icnSupport,
        title: localizations.support,
        badgeCount: getSupportBadgeCount(),
        onTap: () => context.push('${context.currentPath}/ticket-list'),
      ),
      if (canGiveFeedback)
        MenuListWidget(
          key: const ValueKey('feedback'),
          icon: SvgIcons.icnNote,
          title: localizations.giveFeedback,
          onTap: () => context.push('${context.currentPath}/feedback'),
        ),
      MenuListWidget(
        key: const ValueKey('legal'),
        icon: SvgIcons.icnLegal,
        title: localizations.legal,
        onTap: () => context.push('${context.currentPath}/legal'),
      ),
    ];

    List<Widget> companyWidgets = <Widget>[
      MenuListWidget(
        key: const ValueKey('common-setting'),
        icon: SvgIcons.icnSetting,
        title: localizations.commonSetting,
        onTap: () => context.push('${context.currentPath}/common-setting'),
      ),
      MenuListWidget(
        key: const ValueKey('attendance-grace-settings'),
        icon: SvgIcons.icnCalendar,
        title: localizations.attendanceGraceSettings,
        onTap: () => context.push('${context.currentPath}/attendance-grace-settings'),
      ),
      MenuListWidget(
        key: const ValueKey('company-setting'),
        icon: SvgIcons.icnMultiPerson,
        title: localizations.companySettings,
        onTap: () => context.push('${context.currentPath}/company-settings'),
      ),
      MenuListWidget(
        key: const ValueKey('selfie-reminder-setting'),
        icon: SvgIcons.icnCamera,
        title: localizations.selfieReminderSettings,
        onTap: () => context.push('${context.currentPath}/selfie-reminder-settings'),
      ),
      MenuListWidget(
        key: const ValueKey('holiday-setting'),
        icon: SvgIcons.icnCalendar,
        title: localizations.holidaySetting,
        onTap: () => context.push('${context.currentPath}/holiday-setting'),
      ),
      if (userType == UserType.company ||
          (userType == UserType.companyRole &&
              rolePermissionList.contains(RolePermissionEnum.companySendNotificationList.key)))
        MenuListWidget(
          key: const ValueKey('send-notification'),
          icon: SvgIcons.icnNotification,
          title: localizations.sendNotification,
          onTap: () => context.push('${context.currentPath}/send-notifications'),
        ),
      if (userType == UserType.company ||
          (userType == UserType.companyRole &&
              rolePermissionList.contains(RolePermissionEnum.companySendEmailList.key)))
        MenuListWidget(
          key: const ValueKey('send-email'),
          icon: SvgIcons.icnEmail,
          title: localizations.sendEmail,
          onTap: () => context.push('${context.currentPath}/send-emails'),
        ),
      // MenuListWidget(
      //   key: const ValueKey('leave-setting'),
      //   icon: SvgIcons.icnLeave,
      //   title: localizations.leaveSetting,
      //   onTap: () => context.push('${context.currentPath}/leave-setting'),
      // ),
      // MenuListWidget(
      //   key: const ValueKey('availability-setting'),
      //   icon: SvgIcons.icnCalendar,
      //   title: localizations.availabilitySetting,
      //   onTap: () => context.push('${context.currentPath}/availability-setting'),
      // ),
      ExpandableMenuListWidget(
        key: const ValueKey('policy'),
        icon: SvgIcons.icnPrivacyPolicy,
        title: localizations.policy,
        children: [
          if (userType != UserType.companyRole || _hasPolicyListPermission(rolePermissionList))
            MenuListWidget(
              key: const ValueKey('company-policy'),
              showIcon: false,
              showBullet: true,
              title: localizations.createPolicy,
              onTap: () => context.push('${context.currentPath}/policy'),
            ),
          MenuListWidget(
            key: const ValueKey('my-policy-bullet'),
            showIcon: false,
            showBullet: true,
            title: localizations.myPolicy,
            onTap: () => context.push('${context.currentPath}/my-policy'),
          ),
        ],
      ),
    ];

    if (userType == UserType.companyRole) {
      final rolePermissions = rolePermissionList;
      final permissionToKeyMap = {
        // RolePermissionEnum.availabilitySettingView.key: const ValueKey('availability-setting'),
        // RolePermissionEnum.leaveSettingView.key: const ValueKey('leave-setting'),
        RolePermissionEnum.commonSettingView.key: const ValueKey('common-setting'),
        RolePermissionEnum.holidaySettingView.key: const ValueKey('holiday-setting'),
        RolePermissionEnum.companySettingView.key: const ValueKey('company-setting'),
        RolePermissionEnum.selfieReminderSettingView.key: const ValueKey('selfie-reminder-setting'),
        RolePermissionEnum.graceSettingView.key: const ValueKey('attendance-grace-settings'),
        RolePermissionEnum.companyCmsPageView.key: const ValueKey('legal'),
      };

      companyWidgets.removeWhere(
        (widget) => permissionToKeyMap.entries.any(
          (entry) => widget.key == entry.value && !rolePermissions.contains(entry.key),
        ),
      );
      settingWidget.removeWhere(
        (widget) => permissionToKeyMap.entries.any(
          (entry) => widget.key == entry.value && !rolePermissions.contains(entry.key),
        ),
      );
      helpAndLegalWidgets.removeWhere(
        (widget) => permissionToKeyMap.entries.any(
          (entry) => widget.key == entry.value && !rolePermissions.contains(entry.key),
        ),
      );
    }
    return Scaffold(
      appBar: CustomAppBar(title: context.localizations.settings, showLeading: false),
      body: Scrollbar(
        child: CustomScrollView(
          slivers: [
            const SliverGap(Spacing.normal),
            buildSectionWidget(context: context, title: localizations.privacySecurity, items: securityWidget),
            const SliverGap(Spacing.large),
            if (userType != null &&
                userType != UserType.admin &&
                !{UserType.companyRole, UserType.company}.contains(userType)) ...[
              const SliverGap(Spacing.normal),
              buildSectionWidget(
                context: context,
                title: localizations.appSettings,
                items: settingWidget + appSettingsWidgets,
              ),
              const SliverGap(Spacing.large),
              buildSectionWidget(context: context, title: localizations.helpLegal, items: helpAndLegalWidgets),
              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
            ],
            if ({UserType.companyRole, UserType.company}.contains(userType)) ...[
              const SliverGap(Spacing.normal),
              buildSectionWidget(
                context: context,
                title: localizations.appSettings,
                items: companyWidgets + settingWidget + appSettingsWidgets,
              ),
              const SliverGap(Spacing.large),
              if (helpAndLegalWidgets.isNotEmpty)
                buildSectionWidget(context: context, title: localizations.helpLegal, items: helpAndLegalWidgets),
              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
            ],
          ],
        ),
      ),
    );
  }
}
