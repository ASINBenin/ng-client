(function () {

    angular
        .module('ClientApp')
        .factory('ClientCampaignsService', ['$resource', '$http', ClientCampaignsService]);

    function ClientCampaignsService($resource, $http) {
        var campaignsResource = $resource('api/campaigns/:id', {id: '@id'}, {
            'query': {
                isArray: false
            }
        });
        var accessResource = $resource('api/campaigns/:id/access', {id: '@id'}, {
            'get': {
                method: 'GET'
            },
            'replace': {
                method: 'PUT'
            }
        });

        var submissionsResource = $resource('api/client-anr/:id/submissions', {id: '@id'}, {
            'query': {
                method: 'GET'
            },
            'submit': {
                method: 'POST'
            }
        });
        var preparedReportsResource = $resource('api/client-anr/:id/prepared-reports', {id: '@id'}, {
            'prepare': {
                method: 'POST'
            },
            'query': {
                method: 'GET'
            }
        });
        var signedReportsResource = $resource('api/client-anr/:id/signed-reports', {id: '@id'}, {
            'query': {
                method: 'GET'
            }
        });

        /**
         * Campagnes de l'entité, après synchronisation avec le BackOffice : { campaigns: [], synchronization: '' }.
         */
        // Campagnes ouvertes qui attendent encore un rapport, affichées en pastille dans le menu ;
        // chaque chargement de la liste les met à jour
        var awaitingCampaigns = {count: 0};

        var getCampaigns = function () {
            return campaignsResource.query().$promise.then(function (data) {
                awaitingCampaigns.count = data.campaigns.filter(function (campaign) {
                    return ['inProgress', 'late'].indexOf(getProgress(campaign)) !== -1;
                }).length;

                return data;
            });
        };

        /**
         * Une campagne de l'entité, après synchronisation : { campaign: {}, synchronization: '' }.
         */
        var getCampaign = function (id) {
            return campaignsResource.get({id: id}).$promise;
        };

        function today() {
            return moment().format('YYYY-MM-DD');
        }

        /**
         * La campagne s'ouvre dans l'entité à son début ; sans rapport envoyé à sa fin, l'entité est en retard.
         * Elle peut encore envoyer son rapport jusqu'à la clôture.
         */
        var getProgress = function (campaign) {
            if (campaign.status === 'closed') {
                return 'closed';
            }
            if (campaign.hasReport) {
                return 'reported';
            }
            if (today() < campaign.startDate) {
                return 'upcoming';
            }

            return today() > campaign.endDate ? 'late' : 'inProgress';
        };

        /**
         * Utilisateurs pouvant accéder à l'analyse de la campagne, avec leur droit : { users: [{id, ..., rwd}] }.
         */
        var getAccess = function (id) {
            return accessResource.get({id: id}).$promise;
        };

        /**
         * Remplace les accès ; accesses : [{userId, rwd}], rwd valant 0 (lecture) ou 1 (écriture).
         */
        var setAccess = function (id, accesses) {
            return accessResource.replace({id: id}, {accesses: accesses}).$promise;
        };

        /**
         * Versions du rapport de l'analyse déjà envoyées au BackOffice, la plus récente d'abord : { submissions: [] }.
         */
        var getSubmissions = function (anrId) {
            return submissionsResource.query({id: anrId}).$promise;
        };

        /**
         * Génère le rapport final de l'analyse et le garde de côté, valable une heure :
         * { preparedReport: { token, fileSize, createdAt, expiresAt } }.
         */
        var prepareReport = function (anrId) {
            return preparedReportsResource.prepare({id: anrId}, {}).$promise;
        };

        /**
         * Rapport préparé de l'analyse s'il est encore valable : { preparedReport: { token, ... } | null }.
         */
        var getPreparedReport = function (anrId) {
            return preparedReportsResource.query({id: anrId}).$promise;
        };

        /**
         * L'utilisateur renonce au rapport préparé : le serveur supprime le fichier.
         */
        var discardPreparedReport = function (anrId, token) {
            return $http.delete('api/client-anr/' + anrId + '/prepared-reports/' + token);
        };

        /**
         * Rapports finaux de l'analyse signés dans le module de signature : { signedReports: [{ id, title, signedAt, fileSize }] }.
         */
        var getSignedReports = function (anrId) {
            return signedReportsResource.query({id: anrId}).$promise;
        };

        /**
         * Envoie au BackOffice un rapport déjà relu : data vaut { token } (rapport préparé) ou { signatureRequestId }
         * (rapport signé). Renvoie la version créée { submission: {} }.
         */
        var submitReport = function (anrId, data) {
            return submissionsResource.submit({id: anrId}, data).$promise;
        };

        /**
         * Adresse locale d'un PDF du serveur, à ouvrir dans un onglet : la lecture doit porter le jeton de session.
         */
        var getPdfUrl = function (path) {
            return getPdf(path).then(function (data) {
                return URL.createObjectURL(new Blob([data], {type: 'application/pdf'}));
            });
        };

        /**
         * Contenu d'un PDF du serveur.
         */
        var getPdf = function (path) {
            return $http.get(path, {responseType: 'arraybuffer'}).then(function (response) {
                return response.data;
            });
        };

        return {
            getCampaigns: getCampaigns,
            awaitingCampaigns: awaitingCampaigns,
            getCampaign: getCampaign,
            getProgress: getProgress,
            getAccess: getAccess,
            setAccess: setAccess,
            getSubmissions: getSubmissions,
            prepareReport: prepareReport,
            getPreparedReport: getPreparedReport,
            discardPreparedReport: discardPreparedReport,
            getSignedReports: getSignedReports,
            submitReport: submitReport,
            getPdfUrl: getPdfUrl,
            getPdf: getPdf
        };
    }

})();
