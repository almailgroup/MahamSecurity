import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/custom_switch.dart';
import 'package:security_saas/src/presentation/components/menu_list.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/theme/theme_bloc.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'logic/settings_bloc.dart';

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
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    List<Widget> settingWidget = <Widget>[
      MenuListWidget(
        key: const ValueKey('leave-policy'),
        icon: SvgIcons.icnPrivacyPolicy,
        title: localizations.leavePolicy,
        onTap: () => context.push('${context.currentPath}/leave-policy'),
      ),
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
                              child: isSelected ? const Icon(Icons.check, color: AppColors.offWhiteColor) : null,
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

    List<Widget> helpAndLegalWidgets = <Widget>[
      MenuListWidget(
        key: const ValueKey('support'),
        icon: SvgIcons.icnSupport,
        title: localizations.support,
        onTap: () => context.push('${context.currentPath}/ticket-list'),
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
        key: const ValueKey('company-setting'),
        icon: SvgIcons.icnSetting,
        title: localizations.companySettings,
        onTap: () => context.push('${context.currentPath}/company-settings'),
      ),
      MenuListWidget(
        key: const ValueKey('leave-setting'),
        icon: SvgIcons.icnLeave,
        title: localizations.leaveSetting,
        onTap: () => context.push('${context.currentPath}/leave-setting'),
      ),
      MenuListWidget(
        key: const ValueKey('holiday-setting'),
        icon: SvgIcons.icnShift,
        title: localizations.holidaySetting,
        onTap: () => context.push('${context.currentPath}/holiday-setting'),
      ),
      // MenuListWidget(
      //   key: const ValueKey('availability-setting'),
      //   icon: SvgIcons.icnCalendar,
      //   title: localizations.availabilitySetting,
      //   onTap: () => context.push('${context.currentPath}/availability-setting'),
      // ),
    ];

    if (userType == UserType.supervisor) {
      final rolePermissions = rolePermissionList;
      final permissionToKeyMap = {
        RolePermissionEnum.leavePolicyList.key: const ValueKey('leave-policy'),
        // RolePermissionEnum.availabilitySettingView.key: const ValueKey('availability-setting'),
        RolePermissionEnum.leaveSettingView.key: const ValueKey('leave-setting'),
        RolePermissionEnum.holidaySettingView.key: const ValueKey('holiday-setting'),
        RolePermissionEnum.companySettingView.key: const ValueKey('company-setting'),
        RolePermissionEnum.companyCmsPageView.key: const ValueKey('legal'),
        RolePermissionEnum.supervisorSupportTicketList.key: const ValueKey('support'),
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
            if (userType == UserType.guard) ...[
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
            if ({UserType.supervisor, UserType.company}.contains(userType)) ...[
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
