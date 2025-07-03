import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shifting_list/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../../../../logic/user_profile/user_profile_bloc.dart';
import 'create_shifting/create_shifting_screen.dart';
import 'logic/shifting_list_bloc.dart';
import 'logic/shifting_list_event.dart';
import 'logic/shifting_list_state.dart';

class ShiftingListView extends StatelessWidget {
  const ShiftingListView({super.key, this.fromHomeView = false});

  final bool fromHomeView;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => ShiftingListBloc(
            const ShiftingListState(),
            companyRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: _ShiftingListView(fromHomeView: fromHomeView),
    );
  }
}

class _ShiftingListView extends StatefulWidget {
  const _ShiftingListView({this.fromHomeView = false});

  final bool fromHomeView;

  @override
  State<_ShiftingListView> createState() => _ShiftingListViewState();
}

class _ShiftingListViewState extends State<_ShiftingListView> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<ShiftingListBloc, List<ShiftingModel>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final state = context.read<ShiftingListBloc>().state;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.shiftingList, showLeading: !widget.fromHomeView),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.shiftingList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<ShiftingListBloc>(
                  loadingWidget: ListView.separated(
                    separatorBuilder: (context, index) => const Gap(Spacing.large),
                    padding: PaddingValue.large,
                    itemCount: 10,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const ShiftingItemShimmer(),
                  ),
                  onRetry: () => context.read<ShiftingListBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noShiftingListFound,
                    description: localizations.addShiftingUsingTheBottomRightButton,
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<ShiftingListBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<ShiftingListBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              SliverShiftingList(
                                itemCount: list.length,
                                itemBuilder: (context, index) {
                                  ShiftingModel shiftingModel = list[index];
                                  return ShiftingItemView(
                                    showDeleteButton:
                                        {UserType.supervisor}.contains(userType)
                                            ? (rolePermissionList.contains(RolePermissionEnum.shiftingDelete.key))
                                            : true,
                                    showEditButton:
                                        {UserType.supervisor}.contains(userType)
                                            ? (rolePermissionList.contains(RolePermissionEnum.shiftingUpdate.key))
                                            : true,
                                    data: shiftingModel,
                                    onTapEdit:
                                        () => context
                                            .push(
                                              '${context.currentPath}/create-shifting',
                                              extra: CreateShiftingArgs(
                                                createShiftingType: CreateShiftingType.edit.name,
                                                toTime: shiftingModel.endTime,
                                                fromTime: shiftingModel.startTime,
                                                siteId: shiftingModel.site?.id,
                                                selectShiftingType: shiftingModel.shiftName,
                                                shiftingId: shiftingModel.id,
                                              ),
                                            )
                                            .then((value) {
                                              if (value == true && context.mounted) {
                                                context.read<ShiftingListBloc>().add(const RefreshPaginationList());
                                              }
                                            }),
                                    onTapDelete:
                                        () => onDeleteShifting(
                                          context,
                                          onTap: () {
                                            context.pop();
                                            context.read<ShiftingListBloc>().add(
                                              DeleteShifting(shiftingModel.id, () {
                                                showSuccessMessage(
                                                  context: context,
                                                  content: localizations.shiftDeletedSuccessfully,
                                                );
                                              }),
                                            );
                                          },
                                        ),
                                    onTapActiveInactive: () {
                                      onActiveInActiveShift(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<ShiftingListBloc>().add(UpdateShifting(shiftingModel.id));
                                        },
                                        isActive: shiftingModel.isActive == ActiveStatus.active.value,
                                      );
                                    },
                                  );
                                },
                              ),

                              /// Pagination loader
                              Builder(
                                builder: (context) {
                                  final loading = context.select<ShiftingListBloc, bool>(
                                    (value) => value.state.loading,
                                  );
                                  final reachAtEnd = context.select<ShiftingListBloc, bool>(
                                    (value) => value.state.reachAtEnd,
                                  );

                                  final showLoaderMore = loading && !reachAtEnd && list.isNotEmpty;

                                  return SliverVisibility(
                                    visible: showLoaderMore,
                                    sliver: const SliverMainAxisGroup(
                                      slivers: [
                                        SliverPadding(
                                          padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                          sliver: SliverToBoxAdapter(child: LoadingIndicator()),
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
              ),
      floatingActionButton:
          {UserType.supervisor}.contains(userType) && !(rolePermissionList.contains(RolePermissionEnum.shiftingAdd.key))
              ? null
              : Padding(
                padding: EdgeInsets.only(bottom: widget.fromHomeView ? context.bottomPadding : Spacing.none),
                child: CommonFloatingButton(
                  onPressed:
                      () => context
                          .push(
                            '${context.currentPath}/create-shifting',
                            extra: CreateShiftingArgs(selectShiftingType: CreateShiftingType.create.name),
                          )
                          .then((value) {
                            if (value == true && context.mounted) {
                              context.read<ShiftingListBloc>().add(const RefreshPaginationList());
                            }
                          }),
                ),
              ),
    );
  }
}
