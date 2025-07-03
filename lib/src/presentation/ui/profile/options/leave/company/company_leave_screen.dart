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
      create:
          (context) => CompanyLeaveHistoryBloc(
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

  @override
  void initState() {
    rejectReasonController = TextEditingController();
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<CompanyLeaveHistoryBloc, List<LeaveResponseData>>((value) => value.state.data);
    final state = context.read<CompanyLeaveHistoryBloc>().state;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.leaveList),
      body:
          {UserType.supervisor}.contains(userType) && !(rolePermissionList.contains(RolePermissionEnum.leaveList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<CompanyLeaveHistoryBloc>(
                  loadingWidget: ListView.separated(
                    separatorBuilder: (context, index) => const Gap(Spacing.large),
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 14),
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const CompanyLeaveItemShimmer(),
                  ),
                  onRetry: () => context.read<CompanyLeaveHistoryBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noLeaveListFound,
                    description: localizations.addLeaveUsingTheBottomRightButton,
                  ),
                ),
              )
              : RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  context.read<CompanyLeaveHistoryBloc>().add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<CompanyLeaveHistoryBloc>().add(const LoadMorePaginationList()),
                  child: SafeArea(
                    child: CustomScrollView(
                      slivers: [
                        const SliverGap(Spacing.normal),
                        SliverLeaveBalance(
                          itemCount: list.length,
                          itemBuilder:
                              (context, index) => CompanyLeaveItemView(
                                data: list[index],
                                onLeaveTap: () {
                                  if ({UserType.supervisor}.contains(userType)
                                      ? rolePermissionList.contains(RolePermissionEnum.leaveView.key)
                                      : true) {
                                    context.push('${context.currentPath}/leave-details', extra: list[index].id ?? '');
                                  }
                                },
                                onTapReject: () {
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
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                ),
              ),
      floatingActionButton:
          {UserType.supervisor}.contains(userType) && !(rolePermissionList.contains(RolePermissionEnum.leaveAdd.key))
              ? null
              : CommonFloatingButton(
                onPressed: () {
                  context.push('${context.currentPath}/apply-leave').then((value) {
                    if (value == true && context.mounted) {
                      context.read<CompanyLeaveHistoryBloc>().add(const RefreshPaginationList());
                    }
                  });
                },
              ),
    );
  }
}
