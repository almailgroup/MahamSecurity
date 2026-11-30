import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/availability_day_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/settings/option/availability_setting/logic/availability_setting_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/availability_setting/widget/available_day_widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../logic/user_profile/user_profile_bloc.dart';

class AvailabilitySettingView extends StatelessWidget {
  const AvailabilitySettingView({super.key});

  Future<void> _onUpdateAvailabilitySetting(BuildContext context, AvailabilitySettingState state) async {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(
        context: context,
        content: AppLocalizations.of(context).availabilitySettingUpdatedSuccessfully,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AvailabilitySettingBloc(
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AvailabilitySettingBloc, AvailabilitySettingState>(
        listener: _onUpdateAvailabilitySetting,
        listenWhen: (previous, current) => previous.status != current.status,
        child: const _AvailabilitySettingView(),
      ),
    );
  }
}

class _AvailabilitySettingView extends StatefulWidget {
  const _AvailabilitySettingView();

  @override
  State<_AvailabilitySettingView> createState() => _AvailabilitySettingViewState();
}

class _AvailabilitySettingViewState extends State<_AvailabilitySettingView> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final ThemeData(:colorScheme) = context.theme;
    final ThemeData(:textTheme) = context.theme;
    final state = context.read<AvailabilitySettingBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    bool isPermission = {UserType.companyRole}.contains(userType)
        ? (rolePermissionList.contains(RolePermissionEnum.availabilitySettingUpdate.key))
        : true;

    if (!isPermission) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.availabilitySetting),
        body: const AccessDeniedView(),
      );
    }

    /// available fetch from api
    final daysAvailable = context.select<AvailabilitySettingBloc, List<int>>((value) => value.state.data);

    /// locally show all days
    List<AvailabilityDayModel> days = List.generate(7, (index) {
      final dayData = [
        AvailabilityDayModel(name: l10n.sunday, short: l10n.sun, color: Colors.purple),
        AvailabilityDayModel(name: l10n.monday, short: l10n.mon, color: Colors.blue),
        AvailabilityDayModel(name: l10n.tuesday, short: l10n.tue, color: Colors.green),
        AvailabilityDayModel(name: l10n.wednesday, short: l10n.wed, color: Colors.orange),
        AvailabilityDayModel(name: l10n.thursday, short: l10n.thu, color: Colors.redAccent),
        AvailabilityDayModel(name: l10n.friday, short: l10n.fri, color: Colors.red),
        AvailabilityDayModel(name: l10n.saturday, short: l10n.sat, color: Colors.pink),
      ];
      return AvailabilityDayModel(
        name: dayData[index].name,
        short: dayData[index].short,
        color: dayData[index].color,
        available: daysAvailable.contains(index),
      );
    });
    return Scaffold(
      appBar: CustomAppBar(title: l10n.availabilitySetting),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Expanded(
              child: Scrollbar(
                child: Padding(
                  padding: const EdgeInsets.all(Spacing.xLarge),
                  child: Builder(
                    builder: (context) {
                      return CustomScrollView(
                        slivers: [
                          Builder(
                            builder: (context) {
                              final loading = state.loading;
                              return SliverVisibility(
                                visible: loading,
                                sliver: SliverMainAxisGroup(
                                  slivers: <Widget>[
                                    if (daysAvailable.isNotEmpty) const SliverGap(Spacing.normal),
                                    SliverGuardTypeList(
                                      itemCount: 7,
                                      itemBuilder: (context, index) => const AvailableDayShimmer(),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),

                          /// top view
                          SliverToBoxAdapter(
                            child: TopViewAvailableDay(
                              totalCurrentDayAvailable: daysAvailable.length,
                              l10n: l10n,
                              textTheme: textTheme,
                            ),
                          ),

                          /// all days list
                          const SliverGap(Spacing.xxLarge),
                          SliverSafeArea(
                            sliver: SliverList.separated(
                              itemCount: days.length,
                              itemBuilder: (context, index) {
                                return IgnorePointer(
                                  ignoring: !isPermission,
                                  child: AvailableDaysListView(
                                    days: days[index],
                                    dayIndex: index,
                                    l10n: l10n,
                                    textTheme: textTheme,
                                    colorScheme: colorScheme,
                                  ),
                                );
                              },
                              separatorBuilder: (context, index) => const Gap(Spacing.xLarge),
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                ),
              ),
            ),

            /// save btn and dot indicator
            Visibility(
              visible: isPermission,
              child: AvailableDayBottomView(
                colorScheme: colorScheme,
                l10n: l10n,
                textTheme: textTheme,
                daysAvailable: daysAvailable.length,
                onTapSaveAvailableDay: () {
                  final activeDays = context.read<AvailabilitySettingBloc>().state.data;
                  context.read<AvailabilitySettingBloc>().add(UpdateAvailabilityDays(activeDays));
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
