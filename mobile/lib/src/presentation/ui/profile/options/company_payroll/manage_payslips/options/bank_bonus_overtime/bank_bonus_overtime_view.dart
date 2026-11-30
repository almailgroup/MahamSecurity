import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/request/payroll_request.dart';
import 'package:security_saas/src/data/services/network/response/bank_bonus_overtime.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/logic/bank_bonus_overtime_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/bank_bonus_overtime_bloc.dart';

class BankBonusOvertimeListScreen extends StatelessWidget {
  final BankBonusOvertimeArgs? args;

  const BankBonusOvertimeListScreen({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => BankBonusOvertimeListBloc(
        const BankBonusOvertimeListState(),
        args: args,
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: _BankBonusOvertimeListScreen(args: args),
    );
  }
}

class _BankBonusOvertimeListScreen extends StatefulWidget {
  final BankBonusOvertimeArgs? args;

  const _BankBonusOvertimeListScreen({this.args});

  @override
  State<_BankBonusOvertimeListScreen> createState() => _BankBonusOvertimeListScreenState();
}

class _BankBonusOvertimeListScreenState extends State<_BankBonusOvertimeListScreen> {
  final TextEditingController _searchController = TextEditingController();
  final Map<String, BonusEditDraft> _drafts = {};
  final Map<String, BankEditDraft> _bankDrafts = {};
  final Map<String, String> _noteErrors = {};
  final Map<String, BankFieldErrors> _bankErrors = {};
  final Map<String, GlobalKey> _rowKeys = {};
  final Set<String> _selected = {};
  List<BonusNoteIssue> _issues = [];
  String? _highlightedId;
  String? _pendingFocusId;
  Timer? _searchDebounce;
  bool _saving = false;

  bool get _isBonus => widget.args?.id != DetailsType.bankDetails.label;

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  GlobalKey _rowKey(String id) => _rowKeys.putIfAbsent(id, GlobalKey.new);

  void _onSearchChanged(String value) {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 500), () {
      if (!mounted) return;
      context.read<BankBonusOvertimeListBloc>().applySearch(value);
    });
  }

  void _toggleOne(BankBonusOvertimeResponse data, bool selected) {
    final id = data.id;
    if (id == null || data.payslipReleased == true) return;
    setState(() {
      if (selected) {
        _selected.add(id);
        if (_isBonus) {
          _drafts.putIfAbsent(id, () => BonusEditDraft.fromResponse(data));
        } else {
          _bankDrafts.putIfAbsent(id, () => BankEditDraft.fromResponse(data));
        }
      } else {
        _selected.remove(id);
        _drafts.remove(id);
        _bankDrafts.remove(id);
        _noteErrors.remove(id);
        _bankErrors.remove(id);
        _issues.removeWhere((issue) => issue.id == id);
        if (_highlightedId == id) _highlightedId = null;
      }
    });
  }

  void _toggleAll(List<BankBonusOvertimeResponse> list, bool selected) {
    setState(() {
      for (final data in list) {
        final id = data.id;
        if (id == null || data.payslipReleased == true) continue;
        if (selected) {
          _selected.add(id);
          if (_isBonus) {
            _drafts.putIfAbsent(id, () => BonusEditDraft.fromResponse(data));
          } else {
            _bankDrafts.putIfAbsent(id, () => BankEditDraft.fromResponse(data));
          }
        } else {
          _selected.remove(id);
          _drafts.remove(id);
          _bankDrafts.remove(id);
          _noteErrors.remove(id);
          _bankErrors.remove(id);
          _issues.removeWhere((issue) => issue.id == id);
        }
      }
      if (!selected) _highlightedId = null;
    });
  }

  void _onBankDraftChanged(String id, String holder, String account, String bank, String swift) {
    final draft = _bankDrafts[id];
    if (draft == null) return;
    draft.accountHolderName = holder;
    draft.accountNumber = account;
    draft.bankName = bank;
    draft.swiftCode = swift;
    if (_bankErrors.containsKey(id)) {
      final next = validateBankDraft(draft, context.localizations);
      setState(() {
        if (next.hasError) {
          _bankErrors[id] = next;
        } else {
          _bankErrors.remove(id);
          if (_highlightedId == id) _highlightedId = null;
        }
      });
    }
  }

  void _onDraftChanged(String id, String bonus, String note) {
    final draft = _drafts[id];
    if (draft == null) return;
    draft.bonus = bonus;
    draft.bonusNote = note;
    final valid = parseBonusAmount(bonus) <= 0 || note.trim().length >= 2;
    if (valid && _noteErrors.containsKey(id)) {
      setState(() {
        _noteErrors.remove(id);
        _issues.removeWhere((issue) => issue.id == id);
        if (_highlightedId == id) _highlightedId = null;
      });
    }
  }

  void _scrollTo(String id) {
    final target = _rowKeys[id]?.currentContext;
    if (target == null) return;
    Scrollable.ensureVisible(target, alignment: 0.2, duration: const Duration(milliseconds: 300));
  }

  void _focusIssue(BonusNoteIssue issue) {
    setState(() => _highlightedId = issue.id);
    final list = context.read<BankBonusOvertimeListBloc>().state.data;
    if (list.any((row) => row.id == issue.id)) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _scrollTo(issue.id));
      return;
    }
    _pendingFocusId = issue.id;
    final term = issue.email.trim().isNotEmpty ? issue.email : issue.name;
    _searchController.text = term;
    _searchDebounce?.cancel();
    context.read<BankBonusOvertimeListBloc>().applySearch(term);
  }

  void _schedulePendingFocus(List<BankBonusOvertimeResponse> list) {
    final id = _pendingFocusId;
    if (id == null || !list.any((row) => row.id == id)) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _pendingFocusId != id) return;
      _pendingFocusId = null;
      setState(() => _highlightedId = id);
      _scrollTo(id);
    });
  }

  Future<void> _save() async {
    if (_saving || _selected.isEmpty) return;
    final localizations = context.localizations;
    final changed = <BonusGuardUpdate>[];

    for (final id in _selected) {
      final draft = _drafts[id];
      if (draft == null) continue;
      final bonus = parseBonusAmount(draft.bonus);
      final penalty = parseBonusAmount(draft.penalty);
      final note = bonus > 0 ? draft.bonusNote.trim() : '';
      final originalBonus = parseBonusAmount(draft.originalBonus);
      final originalPenalty = parseBonusAmount(draft.penalty);
      final originalNote = originalBonus > 0 ? draft.originalNote.trim() : '';
      final hasChanged = bonus != originalBonus || penalty != originalPenalty || note != originalNote;
      if (!hasChanged) continue;
      changed.add(BonusGuardUpdate(id: id, bonus: bonus, bonusNote: note, penaltyDeductions: penalty));
    }

    if (changed.isEmpty) {
      showAlertMessage(
        context,
        AlertMessage(
          content: localizations.nothingChanged,
          style: AlertMessageStyle.general,
          position: AlertMessagePosition.top,
        ),
      );
      return;
    }

    final missing = changed.where((guard) => guard.bonus > 0 && guard.bonusNote.trim().length < 2).toList();
    if (missing.isNotEmpty) {
      final message = localizations.bonusNoteRequired;
      setState(() {
        _noteErrors
          ..clear()
          ..addEntries(missing.map((guard) => MapEntry(guard.id, message)));
        _issues = missing
            .map((guard) {
              final draft = _drafts[guard.id];
              return BonusNoteIssue(id: guard.id, name: draft?.name ?? guard.id, email: draft?.email ?? '');
            })
            .toList();
      });
      _focusIssue(_issues.first);
      return;
    }

    setState(() => _saving = true);
    final saved = await context.read<BankBonusOvertimeListBloc>().saveBonus(changed);
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (saved) {
        _selected.clear();
        _drafts.clear();
        _noteErrors.clear();
        _issues = [];
        _highlightedId = null;
        _pendingFocusId = null;
      }
    });
    if (saved) {
      showSuccessMessage(context: context, content: localizations.bonusUpdatedSuccessfully);
    }
  }

  Future<void> _saveBank() async {
    if (_saving || _selected.isEmpty) return;
    final localizations = context.localizations;
    final guards = <BankGuardUpdate>[];
    final errors = <String, BankFieldErrors>{};
    String? firstInvalidId;

    for (final id in _selected) {
      final draft = _bankDrafts[id];
      if (draft == null) continue;
      final fieldErrors = validateBankDraft(draft, localizations);
      if (fieldErrors.hasError) {
        errors[id] = fieldErrors;
        firstInvalidId ??= id;
        continue;
      }
      guards.add(
        BankGuardUpdate(
          guardId: id,
          accountHolderName: draft.accountHolderName.trim(),
          accountNumber: draft.accountNumber.trim(),
          bankName: draft.bankName.trim(),
          swiftCode: draft.swiftCode.trim(),
        ),
      );
    }

    if (errors.isNotEmpty) {
      setState(() {
        _bankErrors
          ..clear()
          ..addAll(errors);
        _highlightedId = firstInvalidId;
      });
      if (firstInvalidId != null) {
        WidgetsBinding.instance.addPostFrameCallback((_) => _scrollTo(firstInvalidId!));
      }
      return;
    }

    setState(() => _saving = true);
    final saved = await context.read<BankBonusOvertimeListBloc>().saveBankDetails(guards);
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (saved) {
        _selected.clear();
        _bankDrafts.clear();
        _bankErrors.clear();
        _highlightedId = null;
      }
    });
    if (saved) {
      showSuccessMessage(context: context, content: localizations.bankDetailsUpdatedSuccessfully);
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<BankBonusOvertimeListBloc, List<BankBonusOvertimeResponse>>(
      (value) => value.state.data,
    );
    final localizations = context.localizations;

    final showBankDetails = widget.args?.id == DetailsType.bankDetails.label;
    final selectable = list.where((row) => row.payslipReleased != true && row.id != null).toList();
    final allSelected = selectable.isNotEmpty && selectable.every((row) => _selected.contains(row.id));
    if (_isBonus) _schedulePendingFocus(list);

    return Scaffold(
      appBar: CustomAppBar(
        title: showBankDetails ? localizations.bankDetails : localizations.bonusAndPenaltyDeductions,
      ),
      bottomNavigationBar: _selected.isNotEmpty
          ? BottomButtonView(
              child: ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: _saving ? null : (_isBonus ? _save : _saveBank),
                child: Text(localizations.save, style: TextStyle(color: context.colorScheme.onPrimary)),
              ),
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(Spacing.large, Spacing.normal, Spacing.large, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SearchTextField(controller: _searchController, onChanged: _onSearchChanged),
                if (_isBonus) ...[
                  const Gap(Spacing.small),
                  Text(
                    localizations.netPayHint,
                    style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.7)),
                  ),
                  if (_issues.isNotEmpty) ...[
                    const Gap(Spacing.small),
                    _BonusNoteIssuesBanner(
                      issues: _issues,
                      onTap: _focusIssue,
                      onDismiss: () => setState(() {
                        _issues = [];
                        _highlightedId = null;
                      }),
                    ),
                  ],
                ],
                if (selectable.isNotEmpty) ...[
                  const Gap(Spacing.xSmall),
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    controlAffinity: ListTileControlAffinity.leading,
                    value: allSelected,
                    title: Text(localizations.selectAll),
                    side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                    activeColor: context.colorScheme.primary,
                    checkColor: context.colorScheme.onPrimary,
                    onChanged: (value) => _toggleAll(list, value ?? false),
                  ),
                ],
              ],
            ),
          ),
          Expanded(child: _buildList(context, list: list, showBankDetails: showBankDetails)),
        ],
      ),
    );
  }

  Widget _buildList(
    BuildContext context, {
    required List<BankBonusOvertimeResponse> list,
    required bool showBankDetails,
  }) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final showPlaceholder = list.isEmpty;

    if (showPlaceholder) {
      return SafeArea(
        child: EmptyStateView<BankBonusOvertimeListBloc>(
          loadingWidget: ListView.separated(
            padding: PaddingValue.large,
            itemCount: 8,
            itemBuilder: (c, _) => BankBonusOvertimeShimmer(showBankDetails: showBankDetails),
            separatorBuilder: (context, index) => const Gap(Spacing.large),
          ),
          onRetry: () => context.read<BankBonusOvertimeListBloc>().add(const FetchPaginationList()),
          placeholder: EmptyDataView(
            icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
            title: showBankDetails ? localizations.noBankDetails : localizations.noBonusDetails,
            description: localizations.noBankBonusDetailsDesc,
          ),
        ),
      );
    }

    return SafeArea(
      top: false,
      child: Scrollbar(
        child: RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () {
            context.read<BankBonusOvertimeListBloc>().add(const RefreshPaginationList());
            return Future.value();
          },
          child: LoadMoreListener(
            onScrollToEnd: () => context.read<BankBonusOvertimeListBloc>().add(const LoadMorePaginationList()),
            child: CustomScrollView(
              slivers: [
                SliverBankBonusOvertimeList(
                  itemCount: list.length,
                  itemBuilder: (context, index) {
                    final data = list[index];
                    if (showBankDetails) {
                      final id = data.id ?? '';
                      return BankEditCard(
                        key: ValueKey(id.isEmpty ? index : id),
                        scrollKey: id.isEmpty ? null : _rowKey(id),
                        data: data,
                        selected: _selected.contains(id),
                        highlighted: _highlightedId == id,
                        errors: _bankErrors[id],
                        draft: _bankDrafts[id],
                        onSelected: (selected) => _toggleOne(data, selected),
                        onChanged: (holder, account, bank, swift) =>
                            _onBankDraftChanged(id, holder, account, bank, swift),
                      );
                    }
                    final id = data.id ?? '';
                    return BonusEditCard(
                      key: ValueKey(id.isEmpty ? index : id),
                      scrollKey: id.isEmpty ? null : _rowKey(id),
                      data: data,
                      selected: _selected.contains(id),
                      highlighted: _highlightedId == id,
                      noteError: _noteErrors[id],
                      draft: _drafts[id],
                      onSelected: (selected) => _toggleOne(data, selected),
                      onChanged: (bonus, note) => _onDraftChanged(id, bonus, note),
                    );
                  },
                ),
                Builder(
                  builder: (context) {
                    final loading = context.select<BankBonusOvertimeListBloc, bool>((value) => value.state.loading);
                    final reachAtEnd = context.select<BankBonusOvertimeListBloc, bool>((value) => value.state.reachAtEnd);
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
            ),
          ),
        ),
      ),
    );
  }
}

class _BonusNoteIssuesBanner extends StatelessWidget {
  const _BonusNoteIssuesBanner({required this.issues, required this.onTap, required this.onDismiss});

  final List<BonusNoteIssue> issues;
  final ValueChanged<BonusNoteIssue> onTap;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;
    return Container(
      width: double.infinity,
      padding: const EdgeInsetsDirectional.all(Spacing.small),
      decoration: BoxDecoration(
        color: colorScheme.errorContainer,
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: colorScheme.error.applyOpacity(0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.error_outline, size: 18, color: colorScheme.error),
              const Gap(Spacing.xSmall),
              Expanded(
                child: Text(
                  localizations.bonusNoteIssuesSummary(issues.length),
                  style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onErrorContainer),
                ),
              ),
              TextButton(onPressed: onDismiss, child: Text(localizations.bonusNoteIssuesDismiss)),
            ],
          ),
          Wrap(
            spacing: Spacing.small,
            children: [
              for (final issue in issues)
                TextButton(
                  onPressed: () => onTap(issue),
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.xSmall),
                    minimumSize: Size.zero,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: Text(issue.name),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
