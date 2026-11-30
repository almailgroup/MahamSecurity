import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/exceptions.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/data/repository/peer_verification_repository.dart';

class AssignPeerVerificationState extends Equatable {
  const AssignPeerVerificationState({
    this.loadingSites = false,
    this.loadingGuards = false,
    this.loadingColleagues = false,
    this.sites = const [],
    this.guards = const [],
    this.colleagues = const [],
    this.siteId,
    this.guardId,
    this.colleagueMessage,
  });

  final bool loadingSites;
  final bool loadingGuards;
  final bool loadingColleagues;
  final List<PeerPerson> sites;
  final List<PeerPerson> guards;
  final List<PeerPerson> colleagues;
  final String? siteId;
  final String? guardId;
  final String? colleagueMessage;

  AssignPeerVerificationState copyWith({
    bool? loadingSites,
    bool? loadingGuards,
    bool? loadingColleagues,
    List<PeerPerson>? sites,
    List<PeerPerson>? guards,
    List<PeerPerson>? colleagues,
    String? siteId,
    String? guardId,
    String? colleagueMessage,
    bool clearSite = false,
    bool clearGuard = false,
    bool clearColleagueMessage = false,
  }) {
    return AssignPeerVerificationState(
      loadingSites: loadingSites ?? this.loadingSites,
      loadingGuards: loadingGuards ?? this.loadingGuards,
      loadingColleagues: loadingColleagues ?? this.loadingColleagues,
      sites: sites ?? this.sites,
      guards: guards ?? this.guards,
      colleagues: colleagues ?? this.colleagues,
      siteId: clearSite ? null : siteId ?? this.siteId,
      guardId: clearGuard ? null : guardId ?? this.guardId,
      colleagueMessage: clearColleagueMessage ? null : colleagueMessage ?? this.colleagueMessage,
    );
  }

  @override
  List<Object?> get props => [
    loadingSites,
    loadingGuards,
    loadingColleagues,
    sites,
    guards,
    colleagues,
    siteId,
    guardId,
    colleagueMessage,
  ];
}

base class AssignPeerVerificationCubit extends BaseCubit<AssignPeerVerificationState> {
  AssignPeerVerificationCubit({
    required PeerVerificationRepository repository,
    required LoadingHandler loadingHandler,
    this.reassignId,
    this.lockedGuardId,
    this.lockGuard = false,
  }) : _repository = repository,
       _loadingHandler = loadingHandler,
       super(const AssignPeerVerificationState());

  final PeerVerificationRepository _repository;
  final LoadingHandler _loadingHandler;
  final String? reassignId;
  final String? lockedGuardId;
  final bool lockGuard;

  bool get isReassign => reassignId != null && reassignId!.isNotEmpty;

  Future<void> load() async {
    if (isReassign || lockGuard) {
      if (lockedGuardId != null && lockedGuardId!.isNotEmpty) {
        await loadColleagues(guardId: lockedGuardId!);
      }
      return;
    }
    emit(state.copyWith(loadingSites: true));
    final sites = await processRequest(
      _repository.getSites,
      errorHandler: (error, stackTrace) {
        if (!isClosed) emit(state.copyWith(loadingSites: false, sites: const []));
      },
    );
    if (isClosed || sites == null) return;
    emit(state.copyWith(loadingSites: false, sites: sites));
    if (sites.length == 1) {
      await selectSite(sites.first.id ?? '');
    }
  }

  Future<void> selectSite(String siteId) async {
    if (siteId.isEmpty) return;
    emit(
      state.copyWith(
        siteId: siteId,
        clearGuard: true,
        guards: const [],
        colleagues: const [],
        loadingGuards: true,
        loadingColleagues: false,
      ),
    );
    final guards = await processRequest(
      () => _repository.getCheckedInGuards(siteId),
      errorHandler: (error, stackTrace) {
        if (!isClosed) emit(state.copyWith(loadingGuards: false, guards: const []));
      },
    );
    if (isClosed || guards == null) return;
    emit(state.copyWith(loadingGuards: false, guards: guards, siteId: siteId));
  }

  Future<void> selectGuard(String guardId) async {
    emit(state.copyWith(guardId: guardId, colleagues: const [], loadingColleagues: true));
    await loadColleagues(guardId: guardId);
  }

  Future<void> loadColleagues({required String guardId}) async {
    emit(state.copyWith(loadingColleagues: true, guardId: guardId, clearColleagueMessage: true));
    final lookup = await processRequest(
      () => _repository.getColleagues(
        guardId: guardId,
        peerVerificationId: isReassign ? reassignId : null,
        siteId: isReassign || lockGuard ? null : state.siteId,
      ),
      errorHandler: (error, stackTrace) {
        if (!isClosed) {
          emit(
            state.copyWith(
              loadingColleagues: false,
              colleagues: const [],
              colleagueMessage: _colleagueErrorMessage(error),
            ),
          );
        }
      },
    );
    if (isClosed || lookup == null) return;
    emit(
      state.copyWith(
        loadingColleagues: false,
        colleagues: lookup.colleagues,
        guardId: guardId,
        siteId: lookup.siteId.isEmpty ? state.siteId : lookup.siteId,
        clearColleagueMessage: true,
      ),
    );
  }

  String? _colleagueErrorMessage(Object error) {
    if (error is InvalidResponseException) {
      final message = error.message?.trim();
      if (message != null && message.isNotEmpty) return message;
      final errors = error.errors;
      if (errors != null) {
        for (final value in errors.values) {
          final text = value?.toString().trim() ?? '';
          if (text.isNotEmpty) return text;
        }
      }
    }
    return null;
  }

  Future<bool> submit({required List<String> colleagueIds, required int deadlineMinutes}) async {
    try {
      await processRequest(
        () {
          if (isReassign) {
            return _repository.reassign(id: reassignId!, colleagueIds: colleagueIds, deadlineMinutes: deadlineMinutes);
          }
          return _repository.assign(
            siteId: state.siteId ?? '',
            guardId: state.guardId ?? '',
            colleagueIds: colleagueIds,
            deadlineMinutes: deadlineMinutes,
          );
        },
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }
}
