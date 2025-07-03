import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../logic/user_profile/user_profile_bloc.dart';

class ComplaintListScreen extends StatelessWidget {
  const ComplaintListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ComplaintListBloc>(
      create:
          (context) => ComplaintListBloc(
            const ComplaintListState(),
            taskRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _ComplaintListView(),
    );
  }
}

class _ComplaintListView extends StatefulWidget {
  const _ComplaintListView();

  @override
  State<_ComplaintListView> createState() => _ComplaintListViewState();
}

class _ComplaintListViewState extends State<_ComplaintListView> with TickerProviderStateMixin {
  @override
  void initState() {
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<ComplaintListBloc, List<ComplaintResponseData>>((value) => value.state.data);
    final state = context.read<ComplaintListBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.complaintList),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.complaintList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<ComplaintListBloc>(
                  loadingWidget: ListView.separated(
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 16),
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const ComplaintListItemShimmer(),
                  ),
                  onRetry: () => context.read<ComplaintListBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noComplaintListFound,
                    description: localizations.noComplaintListFoundDesc,
                  ),
                ),
              )
              : RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  context.read<ComplaintListBloc>().add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<ComplaintListBloc>().add(const LoadMorePaginationList()),
                  child: SafeArea(
                    child: CustomScrollView(
                      slivers: [
                        const SliverGap(Spacing.normal),
                        SliverComplaintList(
                          itemCount: list.length,
                          itemBuilder:
                              (context, index) => ComplaintListItemView(
                                data: list[index],
                                showInfoButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.complaintViewDetails.key))
                                        : true,
                                showDeleteButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.complaintDelete.key))
                                        : true,
                                showEditButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.complaintReply.key))
                                        : true,
                                onInfoIconTap:
                                    () => context.push('${context.currentPath}/complaint-details', extra: list[index]),
                                onTapDelete:
                                    () => onDeleteComplain(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<ComplaintListBloc>().add(
                                          DeleteComplaintList(list[index].id.toString(), () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.complainDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                      },
                                    ),
                                onUpdateTap:
                                    () => context.push(
                                      '${context.currentPath}/update-complaint',
                                      extra: ComplaintResponseData(
                                        id: list[index].id,
                                        reply: list[index].reply,
                                        status: list[index].status,
                                        replyDocuments: list[index].replyDocuments,
                                      ),
                                    ),
                              ),
                        ),
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                ),
              ),
    );
  }
}

Future<void> onDeleteComplain(BuildContext context, {required VoidCallback onTap}) async {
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
