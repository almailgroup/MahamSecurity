import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../../../../logic/user_profile/user_profile_bloc.dart';
import 'logic/guard_list_bloc.dart';

class GuardListScreen extends StatelessWidget {
  const GuardListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => GuardListBloc(
            const GuardListState(),
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _GuardListScreen(),
    );
  }
}

class _GuardListScreen extends StatefulWidget {
  const _GuardListScreen();

  @override
  State<_GuardListScreen> createState() => _GuardListScreenState();
}

class _GuardListScreenState extends State<_GuardListScreen> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<GuardListBloc, List<GuardResponseData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final state = context.read<GuardListBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.guardListTitle),
      body:
          {UserType.supervisor}.contains(userType) && !(rolePermissionList.contains(RolePermissionEnum.guardList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<GuardListBloc>(
                  loadingWidget: ListView.separated(
                    padding: PaddingValue.large,
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const GuardItemShimmer(),
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                  ),
                  onRetry: () => context.read<GuardListBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.emptyGuardTitle,
                    description: localizations.addGuardDesc,
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<GuardListBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<GuardListBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              SliverGuardList(
                                itemCount: list.length,

                                itemBuilder:
                                    (context, index) => GuardItemView(
                                      showInfoButton:
                                          {UserType.supervisor}.contains(userType)
                                              ? (rolePermissionList.contains(RolePermissionEnum.guardView.key))
                                              : true,
                                      showDeleteButton:
                                          {UserType.supervisor}.contains(userType)
                                              ? (rolePermissionList.contains(RolePermissionEnum.guardDelete.key))
                                              : true,
                                      showEditButton:
                                          {UserType.supervisor}.contains(userType)
                                              ? (rolePermissionList.contains(RolePermissionEnum.guardUpdate.key))
                                              : true,
                                      data: list[index],
                                      onTapDelete:
                                          () => onDeleteGuard(
                                            context,
                                            onTap: () {
                                              context.pop();
                                              context.read<GuardListBloc>().add(
                                                DeleteGuardList(list[index].id.toString(), () {
                                                  showSuccessMessage(
                                                    context: context,
                                                    content: localizations.guardDeletedSuccessfully,
                                                  );
                                                }),
                                              );
                                            },
                                          ),
                                      onTapEdit:
                                          () => context
                                              .push(
                                                '${context.currentPath}/guard-entry',
                                                extra: GuardResponseData(
                                                  id: list[index].id,
                                                  moduleType: FormActionType.edit.value,
                                                  name: list[index].name,
                                                  email: list[index].email,
                                                  mobile: list[index].mobile,
                                                  profileImage: list[index].profileImage,
                                                  isActive: list[index].isActive,
                                                  address: list[index].address,
                                                  createdAt: list[index].createdAt,
                                                  guard: list[index].guard,
                                                  guardType: list[index].guardType,
                                                  guardDocuments: list[index].guardDocuments,
                                                ),
                                              )
                                              .then((value) {
                                                if (value == true && context.mounted) {
                                                  context.read<GuardListBloc>().add(const RefreshPaginationList());
                                                }
                                              }),
                                      onTapActiveInactive:
                                          () => onActiveInActiveGuard(
                                            context,
                                            onTap: () {
                                              context.pop();
                                              context.read<GuardListBloc>().add(
                                                ActiveDeActiveGuardList(list[index].id.toString(), index),
                                              );
                                            },
                                            isActive: list[index].isActive == ActiveStatus.active.value,
                                          ),
                                    ),
                              ),
                              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),
      floatingActionButton:
          {UserType.supervisor}.contains(userType) && !(rolePermissionList.contains(RolePermissionEnum.guardAdd.key))
              ? null
              : CommonFloatingButton(
                onPressed:
                    () => context
                        .push(
                          '${context.currentPath}/guard-entry',
                          extra: GuardResponseData(moduleType: FormActionType.add.value),
                        )
                        .then((value) {
                          if (value == true && context.mounted) {
                            context.read<GuardListBloc>().add(const RefreshPaginationList());
                          }
                        }),
              ),
    );
  }
}
