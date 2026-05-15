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
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ComplaintListScreen extends StatelessWidget {
  const ComplaintListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isGuard = userType == UserType.guard;
    return BlocProvider<ComplaintListBloc>(
      create: (context) {
        final bloc = ComplaintListBloc(
          const ComplaintListState(),
          taskRepository: RepositoryProvider.of(context),
          companyRepository: RepositoryProvider.of(context),
          userRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
        );
        if (!isGuard) {
          bloc.add(const GetSiteList());
        }
        return bloc;
      },
      child: const _ComplaintListView(),
    );
  }
}

class _ComplaintListView extends StatefulWidget {
  const _ComplaintListView();

  @override
  State<_ComplaintListView> createState() => _ComplaintListViewState();
}

class _ComplaintListViewState extends State<_ComplaintListView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    _searchController = TextEditingController();
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<ComplaintListBloc, List<ComplaintResponseData>>((value) => value.state.data);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<ComplaintListBloc>();
    final loading = context.select<ComplaintListBloc, bool>((value) => value.state.loading);
    final isSupervisor = {UserType.supervisor}.contains(userType);
    final isGuard = userType == UserType.guard;
    final isCompany = userType == UserType.company;
    final selectedComplainType = bloc.complainType ?? ComplainType.site.type;
    final showSiteFilter = !isGuard && (!isCompany || selectedComplainType == ComplainType.site.type);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.complaintList.key);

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
              if (isCompany)
                FillTabBar(
                  onTap: (index) {
                    final complainType = index == 0 ? ComplainType.site.type : ComplainType.guard.type;
                    context.read<ComplaintListBloc>().add(ChangeComplaintType(complainType));
                  },
                  tabs: [
                    Tab(text: localizations.siteComplaint),
                    Tab(text: localizations.guardComplaint),
                  ],
                ),
              if (_searchController.text.isNotEmpty || list.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                  child: SearchTextField(
                    controller: _searchController,
                    onChanged: (value) => bloc.add(SearchComplainList(value)),
                    onTapFilter: () async {
                      Map<String, String?>? result = await filterComplainDialog(
                        context: context,
                        selectStatus: bloc.selectStatus?.getLocalizedValue(),
                        selectSite: bloc.selectSite?.name,
                        siteList: bloc.siteList?.map((element) => element.name!).toList() ?? [],
                        showSiteFilter: showSiteFilter,
                      );
                      if (result == null) return;
                      bloc.add(
                        OnApplyFilterEvent(selectStatus: result['selectStatus'], selectSite: result['selectSite']),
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
                            SliverComplaintList(
                              itemCount: list.length,
                              itemBuilder: (context, index) => ComplaintListItemView(
                                data: list[index],
                                isGuard: isGuard,
                                showInfoButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.complaintViewDetails.key))
                                    : true,
                                showDeleteButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.complaintDelete.key))
                                    : true,
                                showEditButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.complaintReply.key))
                                    : true,
                                onInfoIconTap: () =>
                                    context.push('${context.currentPath}/complaint-details', extra: list[index]),
                                onTapDelete: () => onDeleteComplain(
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
                                onUpdateTap: () {
                                  final editPath = isGuard ? 'add-complaint' : 'update-complaint';
                                  final editArgs = isGuard
                                      ? ComplaintResponseData(
                                          id: list[index].id,
                                          subject: list[index].subject,
                                          description: list[index].description,
                                          documents: list[index].documents,
                                        )
                                      : ComplaintResponseData(
                                          id: list[index].id,
                                          reply: list[index].reply,
                                          status: list[index].status,
                                          replyDocuments: list[index].replyDocuments,
                                        );
                                  context.push('${context.currentPath}/$editPath', extra: editArgs).then((value) {
                                    if (value != null && context.mounted) {
                                      context.read<ComplaintListBloc>().add(const RefreshPaginationList());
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

    final complaintContent = Scaffold(
      appBar: CustomAppBar(
        title: localizations.complaintList,
        action: [
          BlocBuilder<ComplaintListBloc, PaginationListState<ComplaintResponseData>>(
            builder: (context, state) {
              final bloc = context.read<ComplaintListBloc>();
              if (!bloc.isFilterApplied) {
                return const SizedBox.shrink();
              }
              return TextButton(
                onPressed: () {
                  context.read<ComplaintListBloc>().add(const ClearComplaintFilters());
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
      floatingActionButton: isGuard
          ? CommonFloatingButton(
              onPressed: () => context.push('${context.currentPath}/add-complaint').then((value) {
                if (value == true && context.mounted) {
                  context.read<ComplaintListBloc>().add(const RefreshPaginationList());
                }
              }),
            )
          : null,
      body: SafeArea(top: false, child: buildBody()),
    );

    return isCompany ? DefaultTabController(length: 2, child: complaintContent) : complaintContent;
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      separatorBuilder: (context, index) => const Gap(Spacing.large),
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.normal),
      itemCount: 20,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const ComplaintListItemShimmer(),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noComplaintListFound,
      description: l10n.noComplaintListFoundDesc,
    );
  }

  Widget _buildBottomLoader(List<ComplaintResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<ComplaintListBloc, bool>((value) => value.state.reachAtEnd);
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
