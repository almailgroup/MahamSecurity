import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/logic/holiday_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/logic/holiday_list_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/logic/holiday_list_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../presentation.dart';

class HolidayListView extends StatelessWidget {
  const HolidayListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => HolidayListBloc(
        const HolidayListState(),
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _HolidayListView(),
    );
  }
}

class _HolidayListView extends StatefulWidget {
  const _HolidayListView();

  @override
  State<_HolidayListView> createState() => _HolidayListViewState();
}

class _HolidayListViewState extends State<_HolidayListView> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<HolidayListBloc, List<HolidayResponseData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final state = context.read<HolidayListBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canUpdateHoliday =
        !isSupervisor ||
        (rolePermissionList.contains(RolePermissionEnum.holidaySettingUpdate.key) &&
            rolePermissionList.contains(RolePermissionEnum.holidaySettingView.key));
    final canView = !isSupervisor || (rolePermissionList.contains(RolePermissionEnum.holidaySettingView.key));

    return Scaffold(
      appBar: CustomAppBar(title: localizations.holidayList),
      body: canView
          ? (list.isEmpty || state.loading)
                ? SafeArea(
                    child: EmptyStateView<HolidayListBloc>(
                      loadingWidget: ListView.separated(
                        separatorBuilder: (context, index) {
                          return const Gap(Spacing.large);
                        },
                        padding: PaddingValue.large,
                        itemCount: 20,
                        physics: const NeverScrollableScrollPhysics(),
                        shrinkWrap: true,
                        itemBuilder: (c, _) => const HolidayItemShimmer(),
                      ),
                      onRetry: () => context.read<HolidayListBloc>().add(const FetchPaginationList()),
                      placeholder: EmptyDataView(
                        icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                        title: localizations.noHolidayListFound,
                        description: localizations.addHolidayUsingTheBottomRightButton,
                      ),
                    ),
                  )
                : SafeArea(
                    top: false,
                    child: Scrollbar(
                      child: RefreshIndicator(
                        displacement: mediaQueryPadding.top + Spacing.small,
                        onRefresh: () {
                          context.read<HolidayListBloc>().add(const RefreshPaginationList());
                          return Future.value();
                        },
                        child: LoadMoreListener(
                          onScrollToEnd: () => context.read<HolidayListBloc>().add(const LoadMorePaginationList()),
                          child: Builder(
                            builder: (context) {
                              return CustomScrollView(
                                slivers: [
                                  const SliverGap(Spacing.large),
                                  SliverHolidayList(
                                    itemCount: list.length,
                                    itemBuilder: (context, index) => HolidayItemView(
                                      showDeleteButton: {UserType.companyRole}.contains(userType)
                                          ? (rolePermissionList.contains(RolePermissionEnum.holidaySettingUpdate.key))
                                          : true,
                                      data: list[index],
                                      onTapDelete: () => onDeleteHoliday(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<HolidayListBloc>().add(
                                            DeleteHoliday(list[index].id.toString(), () {
                                              showSuccessMessage(
                                                context: context,
                                                content: localizations.holidayDeletedSuccessfully,
                                              );
                                            }),
                                          );
                                        },
                                      ),
                                    ),
                                  ),
                                  Builder(
                                    builder: (context) {
                                      final loading = context.select<HolidayListBloc, bool>(
                                        (value) => value.state.loading,
                                      );
                                      final reachAtEnd = context.select<HolidayListBloc, bool>(
                                        (value) => value.state.reachAtEnd,
                                      );

                                      final showLoaderMore = loading && !reachAtEnd && list.isNotEmpty;

                                      return SliverVisibility(
                                        visible: showLoaderMore,
                                        sliver: const SliverMainAxisGroup(
                                          slivers: [
                                            SliverPadding(
                                              padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                              sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                                            ),
                                          ],
                                        ),
                                      );
                                    },
                                  ),
                                  SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                                ],
                              );
                            },
                          ),
                        ),
                      ),
                    ),
                  )
          : const AccessDeniedView(),
      floatingActionButton: canUpdateHoliday
          ? CommonFloatingButton(
              onPressed: () {
                final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
                context
                    .push(
                      '${context.currentPath}/add-holiday',
                      extra: HolidayResponseData(
                        unavailableDates: list
                            .map((e) => (DateTime.parse(e.date?.convertUtcToZone(timezone) ?? '')))
                            .toList(),
                      ),
                    )
                    .then((value) {
                      if (value == true && context.mounted) {
                        context.read<HolidayListBloc>().add(const RefreshPaginationList());
                      }
                    });
              },
            )
          : null,
    );
  }
}
