import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/selfie_reminder_setting_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/selfie_reminder_settings_bloc.dart';
import 'logic/selfie_reminder_settings_event.dart';
import 'logic/selfie_reminder_settings_state.dart';

class SelfieReminderSettingsScreen extends StatelessWidget {
  const SelfieReminderSettingsScreen({super.key});

  void _onStatusChanged(BuildContext context, SelfieReminderSettingsState state) {
    if (state.saveStatus case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).settingUpdatedSuccessfully);
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final userType = UserType.fromValue(context.select<UserProfileBloc, int?>((value) => value.state.data?.userType));
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final canView =
        userType != UserType.companyRole ||
        rolePermissionList.contains(RolePermissionEnum.selfieReminderSettingView.key);
    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: context.localizations.selfieReminderSettings),
        body: const AccessDeniedView(),
      );
    }

    return BlocProvider(
      create: (context) => SelfieReminderSettingsBloc(
        settingRepository: RepositoryProvider.of<SettingRepository>(context),
        companyRepository: RepositoryProvider.of<CompanyRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(LoadSettingsEvent()),
      child: BlocListener<SelfieReminderSettingsBloc, SelfieReminderSettingsState>(
        listenWhen: (prev, curr) => prev.saveStatus != curr.saveStatus,
        listener: _onStatusChanged,
        child: const _SelfieReminderSettingsView(),
      ),
    );
  }
}

class _SelfieReminderSettingsView extends StatelessWidget {
  const _SelfieReminderSettingsView();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userType = UserType.fromValue(context.select<UserProfileBloc, int?>((value) => value.state.data?.userType));
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final canUpdate =
        userType != UserType.companyRole ||
        (rolePermissionList.contains(RolePermissionEnum.selfieReminderSettingView.key) &&
            rolePermissionList.contains(RolePermissionEnum.selfieReminderSettingUpdate.key));

    return Scaffold(
      appBar: CustomAppBar(title: localizations.selfieReminderSettings),
      body: BlocBuilder<SelfieReminderSettingsBloc, SelfieReminderSettingsState>(
        buildWhen: (prev, curr) => prev.loadStatus != curr.loadStatus,
        builder: (context, state) {
          if (state.loadStatus is ProgressStatusProcessing) {
            return const _SelfieReminderSettingsShimmer();
          }

          if (state.loadStatus is ProgressStatusFailed) {
            return Center(child: Text(localizations.unknownErrorTitle));
          }

          return SingleChildScrollView(
            child: Padding(
              padding: const EdgeInsets.all(Spacing.normal),
              child: Column(
                children: [
                  _CompanyDefaultSettingsCard(readOnly: !canUpdate),
                  const Gap(Spacing.normal),
                  _SiteOverrideSettingsCard(readOnly: !canUpdate),
                  const Gap(120),
                ],
              ),
            ),
          );
        },
      ),
      bottomNavigationBar: canUpdate
          ? BottomButtonView(
              child: BlocBuilder<SelfieReminderSettingsBloc, SelfieReminderSettingsState>(
                builder: (context, state) {
                  return ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: state.isValid
                        ? () {
                            context.read<SelfieReminderSettingsBloc>().add(SaveSettingsEvent());
                          }
                        : null,
                    child: Text(localizations.save, style: TextStyle(color: context.colorScheme.onPrimary)),
                  );
                },
              ),
            )
          : null,
    );
  }
}

class _SelfieReminderSettingsShimmer extends StatelessWidget {
  const _SelfieReminderSettingsShimmer();

  @override
  Widget build(BuildContext context) {
    return const SingleChildScrollView(
      physics: NeverScrollableScrollPhysics(),
      child: Padding(
        padding: EdgeInsets.all(Spacing.normal),
        child: Column(
          children: [
            Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: EdgeInsets.all(Spacing.normal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 180),
                    Gap(Spacing.normal),
                    Divider(),
                    Gap(Spacing.small),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [TextShimmer(width: 160), Gap(4), TextShimmer(width: 220)],
                          ),
                        ),
                        Gap(Spacing.normal),
                        BoxShimmer(width: 48, height: 28, radius: 14),
                      ],
                    ),
                    Gap(Spacing.normal),
                    TextShimmer(width: 120),
                    Gap(Spacing.xSmall),
                    BoxShimmer(width: double.infinity, height: 48, radius: Spacing.xSmall),
                    Gap(Spacing.small),
                    TextShimmer(width: 200),
                    Gap(Spacing.normal),
                    TextShimmer(width: 140),
                    Gap(Spacing.xSmall),
                    BoxShimmer(width: double.infinity, height: 48, radius: Spacing.xSmall),
                    Gap(Spacing.small),
                    TextShimmer(width: 220),
                  ],
                ),
              ),
            ),
            Gap(Spacing.normal),
            Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: EdgeInsets.all(Spacing.normal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 160),
                    Gap(4),
                    TextShimmer(width: 240),
                    Gap(Spacing.normal),
                    BoxShimmer(width: double.infinity, height: 48, radius: Spacing.xSmall),
                    Gap(Spacing.normal),
                    Divider(),
                    Gap(Spacing.normal),
                    BoxShimmer(width: double.infinity, height: 140, radius: Spacing.small),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CompanyDefaultSettingsCard extends StatefulWidget {
  const _CompanyDefaultSettingsCard({this.readOnly = false});

  final bool readOnly;

  @override
  State<_CompanyDefaultSettingsCard> createState() => _CompanyDefaultSettingsCardState();
}

class _CompanyDefaultSettingsCardState extends State<_CompanyDefaultSettingsCard> {
  late final TextEditingController _countController;
  late final TextEditingController _timeoutController;
  late final TextEditingController _warningController;
  late final TextEditingController _cooldownController;

  @override
  void initState() {
    super.initState();
    final state = context.read<SelfieReminderSettingsBloc>().state;
    _countController = TextEditingController(text: state.selfieReminderCount.value);
    _timeoutController = TextEditingController(text: state.selfieActionTimeoutMinutes.value);
    _warningController = TextEditingController(text: state.selfieWarningUploadMinutes.value);
    _cooldownController = TextEditingController(text: state.selfieResendCooldownMinutes.value);
  }

  @override
  void dispose() {
    _countController.dispose();
    _timeoutController.dispose();
    _warningController.dispose();
    _cooldownController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    final localizations = context.localizations;

    return BlocConsumer<SelfieReminderSettingsBloc, SelfieReminderSettingsState>(
      listenWhen: (prev, curr) =>
          prev.selfieReminderCount != curr.selfieReminderCount ||
          prev.selfieActionTimeoutMinutes != curr.selfieActionTimeoutMinutes ||
          prev.selfieWarningUploadMinutes != curr.selfieWarningUploadMinutes ||
          prev.selfieResendCooldownMinutes != curr.selfieResendCooldownMinutes,
      listener: (context, state) {
        if (_countController.text != state.selfieReminderCount.value) {
          _countController.text = state.selfieReminderCount.value;
        }
        if (_timeoutController.text != state.selfieActionTimeoutMinutes.value) {
          _timeoutController.text = state.selfieActionTimeoutMinutes.value;
        }
        if (_warningController.text != state.selfieWarningUploadMinutes.value) {
          _warningController.text = state.selfieWarningUploadMinutes.value;
        }
        if (_cooldownController.text != state.selfieResendCooldownMinutes.value) {
          _cooldownController.text = state.selfieResendCooldownMinutes.value;
        }
      },
      builder: (context, state) {
        return Card(
          margin: EdgeInsets.zero,
          child: Padding(
            padding: const EdgeInsets.all(Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  localizations.companyDefaultSettings,
                  style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                ),
                const Gap(Spacing.normal),
                const Divider(),
                const Gap(Spacing.small),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            localizations.enableSelfieReminders,
                            style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                          ),
                          const Gap(4),
                          Text(
                            localizations.enableSelfieRemindersDesc,
                            style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                          ),
                        ],
                      ),
                    ),
                    const Gap(Spacing.normal),
                    Switch(
                      value: state.selfieReminderEnabled,
                      onChanged: (val) {
                        context.read<SelfieReminderSettingsBloc>().add(ToggleCompanyReminderEvent(val));
                      },
                    ),
                  ],
                ),
                if (state.selfieReminderEnabled) ...[
                  const Gap(Spacing.normal),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      InputFieldDecoration(
                        labelText: localizations.reminderCount,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            CommonTextField(
                              controller: _countController,
                              readOnly: widget.readOnly,
                              keyboardType: TextInputType.number,
                              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                              onChanged: (val) {
                                context.read<SelfieReminderSettingsBloc>().add(ChangeCompanyReminderCountEvent(val));
                              },
                              errorText: widget.readOnly ? null : state.selfieReminderCount.getErrorMessage(context),
                              enabledBorder: OutlineInputBorder(
                                borderSide: BorderSide(
                                  color: !widget.readOnly && state.selfieReminderCount.error != null
                                      ? theme.colorScheme.error
                                      : theme.colorScheme.outlineVariant,
                                ),
                                borderRadius: BorderRadius.circular(Spacing.xSmall),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderSide: BorderSide(
                                  color: !widget.readOnly && state.selfieReminderCount.error != null
                                      ? theme.colorScheme.error
                                      : theme.colorScheme.primary,
                                  width: 2.0,
                                ),
                                borderRadius: BorderRadius.circular(Spacing.xSmall),
                              ),
                            ),
                            const Gap(Spacing.small),
                            Text(
                              localizations.reminderCountDesc,
                              style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                            ),
                          ],
                        ),
                      ),
                      const Gap(Spacing.normal),
                      InputFieldDecoration(
                        labelText: localizations.selfieActionTimeoutMinutes,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            CommonTextField(
                              controller: _timeoutController,
                              readOnly: widget.readOnly,
                              keyboardType: TextInputType.number,
                              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                              onChanged: (val) {
                                context.read<SelfieReminderSettingsBloc>().add(ChangeCompanyActionTimeoutEvent(val));
                              },
                              errorText: widget.readOnly ? null : state.selfieActionTimeoutMinutes.getErrorMessage(context),
                              enabledBorder: OutlineInputBorder(
                                borderSide: BorderSide(
                                  color: !widget.readOnly && state.selfieActionTimeoutMinutes.error != null
                                      ? theme.colorScheme.error
                                      : theme.colorScheme.outlineVariant,
                                ),
                                borderRadius: BorderRadius.circular(Spacing.xSmall),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderSide: BorderSide(
                                  color: !widget.readOnly && state.selfieActionTimeoutMinutes.error != null
                                      ? theme.colorScheme.error
                                      : theme.colorScheme.primary,
                                  width: 2.0,
                                ),
                                borderRadius: BorderRadius.circular(Spacing.xSmall),
                              ),
                            ),
                            const Gap(Spacing.small),
                            Text(
                              localizations.selfieActionTimeoutDesc,
                              style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                            ),
                          ],
                        ),
                      ),
                      const Gap(Spacing.normal),
                      InputFieldDecoration(
                        labelText: localizations.selfieWarningUploadMinutes,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            CommonTextField(
                              controller: _warningController,
                              readOnly: widget.readOnly,
                              keyboardType: TextInputType.number,
                              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                              onChanged: (val) {
                                context.read<SelfieReminderSettingsBloc>().add(ChangeCompanyWarningUploadEvent(val));
                              },
                              errorText: widget.readOnly ? null : state.selfieWarningUploadMinutes.getErrorMessage(context),
                              enabledBorder: OutlineInputBorder(
                                borderSide: BorderSide(
                                  color: !widget.readOnly && state.selfieWarningUploadMinutes.error != null
                                      ? theme.colorScheme.error
                                      : theme.colorScheme.outlineVariant,
                                ),
                                borderRadius: BorderRadius.circular(Spacing.xSmall),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderSide: BorderSide(
                                  color: !widget.readOnly && state.selfieWarningUploadMinutes.error != null
                                      ? theme.colorScheme.error
                                      : theme.colorScheme.primary,
                                  width: 2.0,
                                ),
                                borderRadius: BorderRadius.circular(Spacing.xSmall),
                              ),
                            ),
                            const Gap(Spacing.small),
                            Text(
                              localizations.selfieWarningUploadDesc,
                              style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                            ),
                          ],
                        ),
                      ),
                      const Gap(Spacing.normal),
                      InputFieldDecoration(
                        labelText: localizations.selfieResendCooldownMinutes,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            CommonTextField(
                              controller: _cooldownController,
                              readOnly: widget.readOnly,
                              keyboardType: TextInputType.number,
                              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                              onChanged: (val) {
                                context.read<SelfieReminderSettingsBloc>().add(ChangeCompanyResendCooldownEvent(val));
                              },
                              errorText: widget.readOnly ? null : state.selfieResendCooldownMinutes.getErrorMessage(context),
                              enabledBorder: OutlineInputBorder(
                                borderSide: BorderSide(
                                  color: !widget.readOnly && state.selfieResendCooldownMinutes.error != null
                                      ? theme.colorScheme.error
                                      : theme.colorScheme.outlineVariant,
                                ),
                                borderRadius: BorderRadius.circular(Spacing.xSmall),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderSide: BorderSide(
                                  color: !widget.readOnly && state.selfieResendCooldownMinutes.error != null
                                      ? theme.colorScheme.error
                                      : theme.colorScheme.primary,
                                  width: 2.0,
                                ),
                                borderRadius: BorderRadius.circular(Spacing.xSmall),
                              ),
                            ),
                            const Gap(Spacing.small),
                            Text(
                              localizations.selfieResendCooldownDesc,
                              style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}

class _SiteOverrideSettingsCard extends StatelessWidget {
  const _SiteOverrideSettingsCard({this.readOnly = false});

  final bool readOnly;

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    final localizations = context.localizations;

    return BlocBuilder<SelfieReminderSettingsBloc, SelfieReminderSettingsState>(
      builder: (context, state) {
        final availableSites = state.sites.where((s) => !state.siteOverrides.any((o) => o.siteId == s.id)).toList();

        return Card(
          margin: EdgeInsets.zero,
          child: Padding(
            padding: const EdgeInsets.all(Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      localizations.siteOverrideSettings,
                      style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                    ),
                    const Gap(4),
                    Text(
                      localizations.siteOverrideSettingsDesc,
                      style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                    ),
                    const Gap(Spacing.normal),
                    SizedBox(
                      width: double.infinity,
                      child: CustomDropDown<SiteData>(
                        hintText: localizations.selectSite,
                        enableSearch: true,
                        fieldBorderColor: theme.colorScheme.outlineVariant,
                        dropDownBorderColor: theme.colorScheme.outlineVariant,
                        dropDownFillColor: theme.colorScheme.surfaceContainer,
                        dropDownListBackgroundColor: theme.colorScheme.surfaceContainer,
                        value: null,
                        items: availableSites,
                        itemModel: (s) => s?.name ?? '',
                        onChanged: (site) {
                          if (site != null) {
                            context.read<SelfieReminderSettingsBloc>().add(AddSiteOverrideEvent(site));
                          }
                        },
                      ),
                    ),
                  ],
                ),
                const Gap(Spacing.medium),
                if (state.siteOverrides.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: Spacing.medium),
                    child: Column(
                      children: [
                        Icon(Icons.apartment_outlined, color: theme.colorScheme.onSurfaceVariant),
                        const Gap(Spacing.small),
                        Text(
                          localizations.noSiteOverridesConfigured,
                          style: theme.textTheme.titleSmall,
                          textAlign: TextAlign.center,
                        ),
                        const Gap(4),
                        Text(
                          localizations.allSitesUseCompanyDefault,
                          style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                          textAlign: TextAlign.center,
                        ),
                      ],
                    ),
                  )
                else
                  ListView.separated(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: state.siteOverrides.length,
                    separatorBuilder: (context, index) => const Gap(Spacing.normal),
                    itemBuilder: (context, index) {
                      final override = state.siteOverrides[index];
                      final siteName =
                          state.sites.where((s) => s.id == override.siteId).firstOrNull?.name ??
                          localizations.unknownSite;
                      return _SiteOverrideItem(siteOverride: override, siteName: siteName, readOnly: readOnly);
                    },
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _SiteOverrideItem extends StatefulWidget {
  final SelfieReminderSiteOverride siteOverride;
  final String siteName;
  final bool readOnly;

  const _SiteOverrideItem({required this.siteOverride, required this.siteName, this.readOnly = false});

  @override
  State<_SiteOverrideItem> createState() => _SiteOverrideItemState();
}

class _SiteOverrideItemState extends State<_SiteOverrideItem> {
  late final TextEditingController _countController;
  late final TextEditingController _timeoutController;
  late final TextEditingController _warningController;
  late final TextEditingController _cooldownController;

  @override
  void initState() {
    super.initState();
    _countController = TextEditingController(text: widget.siteOverride.selfieReminderCount.toString());
    _timeoutController = TextEditingController(text: widget.siteOverride.selfieActionTimeoutMinutes.toString());
    _warningController = TextEditingController(text: '${widget.siteOverride.selfieWarningUploadMinutes ?? 15}');
    _cooldownController = TextEditingController(
      text: '${widget.siteOverride.selfieReminderResendCooldownMinutes ?? 30}',
    );
  }

  @override
  void didUpdateWidget(covariant _SiteOverrideItem oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.siteOverride.selfieReminderCount != widget.siteOverride.selfieReminderCount) {
      final currentVal = int.tryParse(_countController.text) ?? 0;
      if (currentVal != widget.siteOverride.selfieReminderCount) {
        _countController.text = widget.siteOverride.selfieReminderCount.toString();
      }
    }
    if (oldWidget.siteOverride.selfieActionTimeoutMinutes != widget.siteOverride.selfieActionTimeoutMinutes) {
      final currentVal = int.tryParse(_timeoutController.text) ?? 0;
      if (currentVal != widget.siteOverride.selfieActionTimeoutMinutes) {
        _timeoutController.text = widget.siteOverride.selfieActionTimeoutMinutes.toString();
      }
    }
    if (oldWidget.siteOverride.selfieWarningUploadMinutes != widget.siteOverride.selfieWarningUploadMinutes) {
      final currentVal = int.tryParse(_warningController.text) ?? 0;
      if (currentVal != widget.siteOverride.selfieWarningUploadMinutes) {
        _warningController.text = '${widget.siteOverride.selfieWarningUploadMinutes ?? 15}';
      }
    }
    if (oldWidget.siteOverride.selfieReminderResendCooldownMinutes !=
        widget.siteOverride.selfieReminderResendCooldownMinutes) {
      final currentVal = int.tryParse(_cooldownController.text) ?? 0;
      if (currentVal != widget.siteOverride.selfieReminderResendCooldownMinutes) {
        _cooldownController.text = '${widget.siteOverride.selfieReminderResendCooldownMinutes ?? 30}';
      }
    }
  }

  @override
  void dispose() {
    _countController.dispose();
    _timeoutController.dispose();
    _warningController.dispose();
    _cooldownController.dispose();
    super.dispose();
  }

  void _onDelete(BuildContext context) {
    final localizations = context.localizations;
    showDialog<void>(
      context: context,
      builder: (_) {
        return CustomAlertDialog(
          title: localizations.deleteSiteOverride,
          description: localizations.confirmDeleteSiteOverride,
          action: Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton(onPressed: () => Navigator.pop(context), child: Text(localizations.cancel)),
              const Gap(8),
              ElevatedButton(
                onPressed: () {
                  context.read<SelfieReminderSettingsBloc>().add(
                    RemoveSiteOverrideEvent(widget.siteOverride.siteId ?? ''),
                  );
                  Navigator.pop(context);
                },
                child: Text(localizations.deleteSiteOverride.split(' ').first),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    final localizations = context.localizations;

    final isCountError = !widget.readOnly &&
        widget.siteOverride.selfieReminderEnabled == true &&
        (widget.siteOverride.selfieReminderCount ?? 0) < 1;
    final timeout = widget.siteOverride.selfieActionTimeoutMinutes ?? 0;
    final warning = widget.siteOverride.selfieWarningUploadMinutes ?? 0;
    final cooldown = widget.siteOverride.selfieReminderResendCooldownMinutes ?? 0;
    final isTimeoutError =
        !widget.readOnly && widget.siteOverride.selfieReminderEnabled == true && (timeout < 3 || timeout > 120);
    final isWarningError =
        !widget.readOnly && widget.siteOverride.selfieReminderEnabled == true && (warning < 3 || warning > 120);
    final isCooldownError =
        !widget.readOnly && widget.siteOverride.selfieReminderEnabled == true && (cooldown < 1 || cooldown > 1440);

    final colorScheme = theme.colorScheme;
    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainer,
        border: Border.all(color: colorScheme.outlineVariant),
        borderRadius: ShapeBorderRadius.medium,
      ),
      padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.small, Spacing.small, Spacing.normal),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: colorScheme.primary.applyOpacity(0.12), shape: BoxShape.circle),
                child: Icon(Icons.apartment_outlined, size: 18, color: colorScheme.primary),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: Text(
                  widget.siteName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              if (!widget.readOnly)
              TextButton.icon(
                onPressed: () => _onDelete(context),
                style: TextButton.styleFrom(
                  foregroundColor: colorScheme.error,
                  iconColor: colorScheme.error,
                  visualDensity: VisualDensity.compact,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.small),
                ),
                icon: const Icon(Icons.delete_outline, size: 18),
                label: Text(localizations.remove),
              ),
            ],
          ),
          const Gap(Spacing.small),
          Padding(
            padding: const EdgeInsetsDirectional.only(end: Spacing.small),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        localizations.enableSelfieReminders,
                        style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      const Gap(2),
                      Text(
                        localizations.enableSelfieRemindersDesc,
                        style: theme.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.small),
                Switch(
                  value: widget.siteOverride.selfieReminderEnabled ?? false,
                  onChanged: (val) {
                    context.read<SelfieReminderSettingsBloc>().add(
                      ToggleSiteOverrideReminderEvent(widget.siteOverride.siteId ?? '', val),
                    );
                  },
                ),
              ],
            ),
          ),
          if (widget.siteOverride.selfieReminderEnabled == true) ...[
            const Gap(Spacing.normal),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InputFieldDecoration(
                  labelText: localizations.reminderCount,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CommonTextField(
                        controller: _countController,
                        readOnly: widget.readOnly,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (val) {
                          context.read<SelfieReminderSettingsBloc>().add(
                            ChangeSiteOverrideReminderCountEvent(widget.siteOverride.siteId ?? '', val),
                          );
                        },
                        errorText: isCountError ? localizations.minimumValueRequired(1) : null,
                        enabledBorder: OutlineInputBorder(
                          borderSide: BorderSide(
                            color: isCountError ? theme.colorScheme.error : theme.colorScheme.outlineVariant,
                          ),
                          borderRadius: BorderRadius.circular(Spacing.xSmall),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderSide: BorderSide(
                            color: isCountError ? theme.colorScheme.error : theme.colorScheme.primary,
                            width: 2.0,
                          ),
                          borderRadius: BorderRadius.circular(Spacing.xSmall),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Text(
                        localizations.reminderCountDesc,
                        style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.normal),
                InputFieldDecoration(
                  labelText: localizations.selfieActionTimeoutMinutes,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CommonTextField(
                        controller: _timeoutController,
                        readOnly: widget.readOnly,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (val) {
                          context.read<SelfieReminderSettingsBloc>().add(
                            ChangeSiteOverrideActionTimeoutEvent(widget.siteOverride.siteId ?? '', val),
                          );
                        },
                        errorText: isTimeoutError
                            ? (timeout > 120
                                  ? localizations.maximumMinutesAllowed(120)
                                  : localizations.minimumMinutesRequired(3))
                            : null,
                        enabledBorder: OutlineInputBorder(
                          borderSide: BorderSide(
                            color: isTimeoutError ? theme.colorScheme.error : theme.colorScheme.outlineVariant,
                          ),
                          borderRadius: BorderRadius.circular(Spacing.xSmall),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderSide: BorderSide(
                            color: isTimeoutError ? theme.colorScheme.error : theme.colorScheme.primary,
                            width: 2.0,
                          ),
                          borderRadius: BorderRadius.circular(Spacing.xSmall),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Text(
                        localizations.selfieActionTimeoutDesc,
                        style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.normal),
                InputFieldDecoration(
                  labelText: localizations.selfieWarningUploadMinutes,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CommonTextField(
                        controller: _warningController,
                        readOnly: widget.readOnly,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (val) {
                          context.read<SelfieReminderSettingsBloc>().add(
                            ChangeSiteOverrideWarningUploadEvent(widget.siteOverride.siteId ?? '', val),
                          );
                        },
                        errorText: isWarningError
                            ? (warning > 120
                                  ? localizations.maximumMinutesAllowed(120)
                                  : localizations.minimumMinutesRequired(3))
                            : null,
                        enabledBorder: OutlineInputBorder(
                          borderSide: BorderSide(
                            color: isWarningError ? theme.colorScheme.error : theme.colorScheme.outlineVariant,
                          ),
                          borderRadius: BorderRadius.circular(Spacing.xSmall),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderSide: BorderSide(
                            color: isWarningError ? theme.colorScheme.error : theme.colorScheme.primary,
                            width: 2.0,
                          ),
                          borderRadius: BorderRadius.circular(Spacing.xSmall),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Text(
                        localizations.selfieWarningUploadDesc,
                        style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.normal),
                InputFieldDecoration(
                  labelText: localizations.selfieResendCooldownMinutes,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CommonTextField(
                        controller: _cooldownController,
                        readOnly: widget.readOnly,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (val) {
                          context.read<SelfieReminderSettingsBloc>().add(
                            ChangeSiteOverrideResendCooldownEvent(widget.siteOverride.siteId ?? '', val),
                          );
                        },
                        errorText: isCooldownError
                            ? (cooldown > 1440
                                  ? localizations.maximumMinutesAllowed(1440)
                                  : localizations.minimumMinutesRequired(1))
                            : null,
                        enabledBorder: OutlineInputBorder(
                          borderSide: BorderSide(
                            color: isCooldownError ? theme.colorScheme.error : theme.colorScheme.outlineVariant,
                          ),
                          borderRadius: BorderRadius.circular(Spacing.xSmall),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderSide: BorderSide(
                            color: isCooldownError ? theme.colorScheme.error : theme.colorScheme.primary,
                            width: 2.0,
                          ),
                          borderRadius: BorderRadius.circular(Spacing.xSmall),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Text(
                        localizations.selfieResendCooldownDesc,
                        style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
