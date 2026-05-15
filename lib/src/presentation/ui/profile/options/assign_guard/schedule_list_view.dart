import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ScheduleListScreen extends StatelessWidget {
  const ScheduleListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) =>
          ScheduleListBloc(
              const ScheduleListState(),
              companyRepository: RepositoryProvider.of(context),
              guardRepository: RepositoryProvider.of(context),
              loadingHandler: LoadingDialogHandler(context: context),
            )
            ..add(const GetSiteList())
            ..add(const GetGuardList()),
      child: const _ScheduleListScreen(),
    );
  }
}

class _ScheduleListScreen extends StatefulWidget {
  const _ScheduleListScreen();

  @override
  State<_ScheduleListScreen> createState() => _ScheduleListScreenState();
}

class _ScheduleListScreenState extends State<_ScheduleListScreen> {
  late final TextEditingController _searchController;
  late DateTime joinDate;
  final userData = DependencyHelper.instance<LocalStorageService>().userData;

  @override
  void initState() {
    _searchController = TextEditingController();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    joinDate = DateTime.parse(userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '');
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<ScheduleListBloc, List<ScheduleResponseData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<ScheduleListBloc>();
    final isSupervisor = {UserType.supervisor}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.schedulingList.key);
    final loading = context.select<ScheduleListBloc, bool>((value) => value.state.loading);
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();

    Widget buildBody() {
      if (!canView) {
        return const SizedBox.shrink();
      }
      return RefreshIndicator(
        displacement: mediaQueryPadding.top + Spacing.small,
        onRefresh: () {
          bloc.add(const RefreshPaginationList());
          return Future.value();
        },
        child: LoadMoreListener(
          onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                child: SearchTextField(
                  controller: _searchController,
                  onChanged: (value) => bloc.add(SearchScheduleList(value)),
                  onTapFilter: () async {
                    Map<String, String?>? result = await filterScheduleDialog(
                      context: context,
                      selectStatus: bloc.selectStatus?.getLocalizedValue(),
                      selectSite: bloc.selectSite?.name,
                      selectGuard: bloc.selectGuard?.name,
                      siteList: bloc.siteList?.map((element) => element.name!).toList() ?? [],
                      guardList: bloc.guardList?.map((element) => element.name!).toList() ?? [],
                      fromDateController: TextEditingController(text: bloc.fromDate),
                      toDateController: TextEditingController(text: bloc.toDate),
                      joinDate: joinDate,
                    );
                    if (result == null) return;
                    bloc.add(
                      OnApplyFilterEvent(
                        selectStatus: result['selectStatus'],
                        selectSite: result['selectSite'],
                        selectGuard: result['selectGuard'],
                        fromDate: result['fromDate'],
                        toDate: result['toDate'],
                      ),
                    );
                  },
                ),
              ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading && list.isEmpty) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(localizations);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverGuardList(
                              itemCount: list.length,
                              itemBuilder: (context, index) => ScheduleItemView(
                                showDeleteButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.schedulingDelete.key))
                                    : true,
                                showEditButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.schedulingUpdate.key))
                                    : true,
                                data: list[index],
                                onTapCancel: () {
                                  CancelStatus status = CancelStatus.values.firstWhere(
                                    (e) => e.value == list[index].isCancel,
                                  );
                                  final today = getTimezoneCurrentDate(timezone);
                                  final toDate = list[index].fromDate;

                                  if (toDate != null) {
                                    final selected = DateTime(toDate.year, toDate.month, toDate.day);

                                    if (!selected.isAfter(today)) {
                                      return showErrorMessage(
                                        context: context,
                                        content: list[index].isCancel == CancelStatus.active.value
                                            ? localizations.youCannotCancelRunningOrPastSchedules
                                            : localizations.youCannotActiveRunningOrPastSchedules,
                                      );
                                    }
                                    onCancelSchedule(
                                      context,
                                      status: status,
                                      onTap: () {
                                        context.pop();
                                        context.read<ScheduleListBloc>().add(
                                          CancelScheduleList(list[index].id.toString()),
                                        );
                                      },
                                    );
                                  }
                                },
                                onTapDelete: () {
                                  onDeleteSchedule(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<ScheduleListBloc>().add(
                                        DeleteScheduleList(
                                          list[index].id.toString(),
                                          () => showSuccessMessage(
                                            context: context,
                                            content: localizations.deleteScheduleSuccessfully,
                                          ),
                                        ),
                                      );
                                    },
                                  );
                                },
                                onTapEdit: () async {
                                  final commonRepository = RepositoryProvider.of<CommonRepository>(context);
                                  final timezone = commonRepository.getCompanyTimeZone();

                                  DateTimeResult shiftDateTime = await convertCompanyTimeZoneToLocalTimeZone(
                                    timezone,
                                    timezone,
                                    list[index].fromDate ?? getTimezoneCurrentDate(timezone),
                                    list[index].toDate ?? getTimezoneCurrentDate(timezone),
                                    list[index].shift?.startTime ?? '',
                                    list[index].shift?.endTime ?? '',
                                  );

                                  final today = getTimezoneCurrentDate(timezone);
                                  final toDate = shiftDateTime.startDateTime;

                                  final selected = DateTime.parse(toDate.toString());

                                  if (!selected.isAfter(today)) {
                                    return showErrorMessage(
                                      context: context,
                                      content: localizations.youCannotEditRunningOrPastSchedules,
                                    );
                                  }
                                  context
                                      .push(
                                        '${context.currentPath}/assign-guard',
                                        extra: ScheduleResponseData(
                                          id: list[index].id,
                                          moduleType: FormActionType.edit.value,
                                          site: list[index].site,
                                          shift: list[index].shift,
                                          guard: list[index].guard,
                                          fromDate: shiftDateTime.startDateTime,
                                          toDate: shiftDateTime.endDateTime,
                                          instructions: list[index].instructions,
                                        ),
                                      )
                                      .then((value) {
                                        if (value == true && context.mounted) {
                                          context.read<ScheduleListBloc>().add(const RefreshPaginationList());
                                        }
                                      });
                                },
                              ),
                            ),
                            _buildBottomLoader(list),
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                          ],
                        ),
                      );
                    }
                  },
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: localizations.scheduleList),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: isSupervisor && !(rolePermissionList.contains(RolePermissionEnum.schedulingAdd.key))
          ? null
          : CommonFloatingButton(
              onPressed: () => context
                  .push(
                    '${context.currentPath}/assign-guard',
                    extra: ScheduleResponseData(moduleType: FormActionType.add.value),
                  )
                  .then((value) {
                    if (value == true && context.mounted) {
                      context.read<ScheduleListBloc>().add(const RefreshPaginationList());
                    }
                  }),
            ),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const ScheduleItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noScheduleListFound,
      description: l10n.noScheduleDesc,
    );
  }

  Widget _buildBottomLoader(List<ScheduleResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<ScheduleListBloc, bool>((value) => value.state.reachAtEnd);
        final showLoaderMore = !reachAtEnd && list.isNotEmpty;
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
    );
  }
}
