import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/user_profile/user_profile_bloc.dart';

class CompanyLeaveScreen extends StatelessWidget {
  const CompanyLeaveScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => CompanyLeaveHistoryBloc(
        const CompanyLeaveHistoryState(),
        leaveRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _CompanyLeaveScreen(),
    );
  }
}

class _CompanyLeaveScreen extends StatefulWidget {
  const _CompanyLeaveScreen();

  @override
  State<_CompanyLeaveScreen> createState() => _CompanyLeaveScreenState();
}

class _CompanyLeaveScreenState extends State<_CompanyLeaveScreen> {
  late final TextEditingController rejectReasonController;
  late final TextEditingController _searchController;
  late DateTime joinDate;
  final userData = DependencyHelper.instance<LocalStorageService>().userData;

  @override
  void initState() {
    rejectReasonController = TextEditingController();
    _searchController = TextEditingController();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    joinDate = DateTime.parse(userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '');
    super.initState();
  }

  @override
  void dispose() {
    rejectReasonController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<CompanyLeaveHistoryBloc, List<LeaveResponseData>>((value) => value.state.data);
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<CompanyLeaveHistoryBloc>();
    final isSupervisor = {UserType.supervisor}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.leaveList.key);
    final loading = context.select<CompanyLeaveHistoryBloc, bool>((value) => value.state.loading);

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
                  onChanged: (value) => bloc.add(SearchLeaveList(value)),
                  onTapFilter: () async {
                    Map<String, String?>? result = await filterLeaveDialog(
                      context: context,
                      selectStatus: bloc.selectStatus?.getLocalizedValue().toLowerCase().capitalize,
                      fromDateController: TextEditingController(text: bloc.fromDate),
                      toDateController: TextEditingController(text: bloc.toDate),
                      joinDate: joinDate,
                      selectLeaveType: bloc.selectLeaveType?.getLocalizedValue(),
                    );
                    if (result == null) return;
                    bloc.add(
                      OnApplyFilterEvent(
                        selectStatus: result['selectStatus'],
                        selectLeaveType: result['selectLeaveType'],
                        startDate: result['startDate'],
                        endDate: result['endDate'],
                      ),
                    );
                  },
                ),
              ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(localizations);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverLeaveBalance(
                              itemCount: list.length,
                              itemBuilder: (context, index) => CompanyLeaveItemView(
                                data: list[index],
                                onLeaveTap: () {
                                  if (isSupervisor
                                      ? rolePermissionList.contains(RolePermissionEnum.leaveView.key)
                                      : true) {
                                    context.push('${context.currentPath}/leave-details', extra: list[index].id ?? '');
                                  }
                                },
                                onTapReject: () {
                                  rejectReasonController.clear();
                                  onRejectLeave(
                                    context,
                                    onTap: () {
                                      if (rejectReasonController.text.isEmpty) {
                                        showErrorMessage(
                                          context: context,
                                          content: localizations.rejectReasonCannotBeEmpty,
                                        );
                                      } else {
                                        context.pop();
                                        context.read<CompanyLeaveHistoryBloc>().add(
                                          RejectLeave(list[index].id ?? '', rejectReasonController.text.trim()),
                                        );
                                      }
                                    },
                                    reasonTextField: InputFieldDecoration(
                                      labelText: localizations.rejectReason,
                                      child: CommonTextField(
                                        controller: rejectReasonController,
                                        textInputAction: TextInputAction.done,
                                        // hintText: localizations.pleaseEnterRejectionReason,
                                      ),
                                    ),
                                  );
                                },
                                onTapApprove: () {
                                  onApproveLeave(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<CompanyLeaveHistoryBloc>().add(ApproveLeave(list[index].id ?? ''));
                                    },
                                  );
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
      appBar: CustomAppBar(
        title: localizations.leaveList,
        action: [
          BlocBuilder<CompanyLeaveHistoryBloc, PaginationListState<LeaveResponseData>>(
            builder: (context, state) {
              final bloc = context.read<CompanyLeaveHistoryBloc>();
              if (!bloc.isFilterApplied) {
                return const SizedBox.shrink();
              }
              return TextButton(
                onPressed: () {
                  context.read<CompanyLeaveHistoryBloc>().add(const ClearLeaveFilters());
                },
                child: Text(
                  context.localizations.clearFilters,
                  style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.primary),
                ),
              );
            },
          ),
        ],
      ),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: isSupervisor && !(rolePermissionList.contains(RolePermissionEnum.leaveAdd.key))
          ? null
          : CommonFloatingButton(
              onPressed: () {
                context
                    .push(
                      '${context.currentPath}/apply-leave',
                      extra: LeaveResponseData(moduleType: FormActionType.add.value),
                    )
                    .then((value) {
                      if (value == true && context.mounted) {
                        context.read<CompanyLeaveHistoryBloc>().add(const RefreshPaginationList());
                      }
                    });
              },
            ),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const CompanyLeaveItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noLeaveListFound,
      description: l10n.addLeaveUsingTheBottomRightButton,
    );
  }

  Widget _buildBottomLoader(List<LeaveResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<CompanyLeaveHistoryBloc, bool>((value) => value.state.reachAtEnd);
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
