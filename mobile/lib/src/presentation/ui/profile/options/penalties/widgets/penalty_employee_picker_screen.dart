import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

class PenaltyEmployeePickerScreen extends StatefulWidget {
  const PenaltyEmployeePickerScreen({
    super.key,
    this.selectedGuardId,
    this.selectedGuardName,
    this.siteId,
    this.assigneeUserType,
    this.isPermission = false,
  });

  final String? selectedGuardId;
  final String? selectedGuardName;
  final String? siteId;
  final int? assigneeUserType;
  final bool isPermission;

  bool get isSiteSupervisor => assigneeUserType == UserType.siteSupervisor.value;

  @override
  State<PenaltyEmployeePickerScreen> createState() => _PenaltyEmployeePickerScreenState();
}

class _PenaltyEmployeePickerScreenState extends State<PenaltyEmployeePickerScreen> {
  final TextEditingController _searchController = TextEditingController();
  Timer? _debounce;

  List<GuardResponseData> _guards = [];
  GuardResponseData? _selectedGuard;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    if (widget.selectedGuardId != null && widget.selectedGuardName != null) {
      _selectedGuard = GuardResponseData(id: widget.selectedGuardId, name: widget.selectedGuardName);
    }
    _fetchGuards('');
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _fetchGuards(String query) async {
    setState(() => _loading = true);
    try {
      final List<GuardResponseData> guards;
      if (widget.isSiteSupervisor) {
        final supervisors = await RepositoryProvider.of<SiteSupervisorRepository>(context).fetchList(
          page: 0,
          limit: 0,
          search: query.isEmpty ? null : query,
          isActive: ActiveStatus.active.value,
          siteId: widget.siteId,
          isPermission: widget.isPermission,
        );
        guards = supervisors
            .map((supervisor) => GuardResponseData(id: supervisor.id, name: supervisor.name, email: supervisor.email))
            .toList();
      } else {
        guards = await RepositoryProvider.of<GuardRepository>(context).getGuardList(
          page: 0,
          search: query.isEmpty ? null : query,
          isActive: ActiveStatus.active.value,
          siteId: widget.siteId,
        );
      }
      if (!mounted) return;
      setState(() {
        _guards = guards;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _guards = [];
        _loading = false;
      });
    }
  }

  void _onSearchChanged(String value) {
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      _fetchGuards(value.trim());
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: widget.isSiteSupervisor ? l10n.siteSupervisorList : l10n.employeeListTitle),
      bottomNavigationBar: _guards.isNotEmpty
          ? BottomButtonView(
              child: ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: _selectedGuard == null ? null : () => context.pop(_selectedGuard),
                child: Text(l10n.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
              ),
            )
          : null,
      body: SafeArea(
        child: Padding(
          padding: PaddingValue.normal,
          child: Column(
            children: [
              CommonTextField(controller: _searchController, hintText: l10n.searchHere, onChanged: _onSearchChanged),
              const Gap(Spacing.normal),
              if (_loading)
                const Expanded(child: Center(child: LoadingIndicator(size: 32)))
              else if (_guards.isEmpty)
                Expanded(
                  child: Center(
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: l10n.noListFound,
                    ),
                  ),
                )
              else
                Expanded(
                  child: ListView.separated(
                    itemCount: _guards.length,
                    separatorBuilder: (_, _) => const Gap(Spacing.medium),
                    itemBuilder: (context, index) {
                      final guard = _guards[index];
                      final name = guard.nameWithEmail;
                      final selected = _selectedGuard?.id == guard.id;

                      return Container(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(Spacing.small),
                          border: Border.all(
                            color: selected
                                ? context.colorScheme.primary
                                : context.colorScheme.onPrimaryContainer.withValues(alpha: 0.25),
                          ),
                        ),
                        child: ListTile(
                          minTileHeight: 50,
                          horizontalTitleGap: 0,
                          contentPadding: EdgeInsets.zero,
                          title: Text(name),
                          leading: Checkbox(
                            value: selected,
                            side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                            activeColor: context.colorScheme.primary,
                            checkColor: context.colorScheme.onPrimary,
                            onChanged: (_) => setState(() => _selectedGuard = guard),
                          ),
                          onTap: () => setState(() => _selectedGuard = guard),
                        ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
